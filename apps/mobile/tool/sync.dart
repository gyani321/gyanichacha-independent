import 'dart:convert';
import 'dart:io';
import 'package:app/api.dart';

void check(bool ok, String step) {
  if (!ok) throw StateError('Check failed: $step');
}

Future<StudentApi> signIn(int grade) async {
  final client = HttpClient();
  try {
    final request = await client.postUrl(
      Uri.parse(
        'http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=demo-api-key',
      ),
    );
    request.followRedirects = false;
    request.headers.contentType = ContentType.json;
    request.write(
      jsonEncode({
        'email': 'learner$grade@example.test',
        'password': 'correct-horse-9',
        'returnSecureToken': true,
      }),
    );
    final response = await request.close();
    check(response.statusCode == 200, 'demo sign in');
    final ticket =
        jsonDecode(await response.transform(utf8.decoder).join())['idToken']
            as String;
    return StudentApi(
      Backend(
        MobileConfig.resolve(
          debug: true,
          android: false,
          usb: false,
          mode: 'demo',
        ),
        (_) => Future.value(ticket),
        () => true,
        () {},
      ),
    );
  } finally {
    client.close(force: true);
  }
}

Future<void> main(List<String> args) async {
  check(
    Platform.environment['GCLOUD_PROJECT'] == 'demo-gyanichacha' &&
        Platform.environment['FIRESTORE_EMULATOR_HOST'] == '127.0.0.1:8080' &&
        Platform.environment['FIREBASE_AUTH_EMULATOR_HOST'] == '127.0.0.1:9099',
    'demo only',
  );
  final api = await signIn(6);
  final id = args.first;
  check((await api.profile())?.grade == 6, 'profile');
  for (final restricted in args.sublist(1, args.length - 1)) {
    try {
      await api.lesson(restricted);
      throw StateError('Restricted payload returned');
    } on Failure catch (e) {
      check([403, 404].contains(e.status), 'restricted lesson');
    }
  }
  stdout.writeln('PASS premium and administratively withdrawn lesson denial');
  final lesson = await api.lesson(id);
  check(
    lesson.blocks.isNotEmpty && lesson.data['progress']['state'] == 'completed',
    'published progress',
  );
  final before = await api.call('getGamificationSummary');
  await api.call('updateLearningProgress', {
    'contentId': id,
    'action': 'completed',
  });
  final after = await api.call('getGamificationSummary');
  for (final key in ['xpTotal', 'coinBalance', 'recentCoinTransactions']) {
    check(
      before.containsKey(key) &&
          jsonEncode(before[key]) == jsonEncode(after[key]),
      'reward stability',
    );
  }
  stdout.writeln(
    'PASS Dart read Chrome completion and verified retry with unchanged XP, coins and transactions',
  );
  await api.call('createBookmark', {'contentId': id});
  check((await api.lesson(id)).bookmarked, 'bookmark');
  await api.call('removeBookmark', {'contentId': id});
  check(!(await api.lesson(id)).bookmarked, 'remove');
  final insight = await api.report('view', {
    'locale': 'hi',
    'filter': {'period': 'week'},
  });
  check(insight['summary'] is Map, 'insights');
  final prefs = row((await api.report('preferences'))['prefs']);
  await api.report('preferences', {
    'save': {
      ...prefs,
      'minutes': 25,
      'quietStart': '22:00',
      'quietEnd': '06:00',
      'reminders': 'daily',
    },
  });
  final saved = row((await api.report('preferences'))['prefs']);
  check(
    saved['minutes'] == 25 && saved['quietStart'] == '22:00',
    'preferences',
  );
  final other = await signIn(2);
  for (final kind in ['weekly', 'monthly']) {
    final req = {
      'kind': kind,
      'locale': kind == 'weekly' ? 'hi' : 'en',
      'filter': {'period': 'week'},
      'requestId': uuid(),
    };
    final report = (await api.report('generate', req))['report'];
    check(
      (await api.report('generate', req))['report'] == report,
      'idempotent report',
    );
    final view = await api.report('read', {'report': report});
    check(view['summary']['period']['from'] is String, 'report period');
    try {
      await other.report('read', {'report': report});
      throw StateError('Other report returned');
    } on Failure catch (e) {
      check(e.status == 403, 'report denial');
    }
  }
  stdout.writeln(
    'PASS reminder and goals update, weekly and monthly snapshots, retry and account denial',
  );
  await api.inbox('list');
  await api.call('getMembership');
  await api.call('studentBilling', {'op': 'history'});
  final assessmentId = args.last;
  final available = await api.call('listAvailableAssessments');
  check(
    rows(available['items']).any((r) => r['id'] == assessmentId),
    'discovery',
  );
  final start = await api.call('startAssessment', {
    'assessmentId': assessmentId,
  });
  final attemptId = start['attemptId'] as String;
  final first = await api.attempt(attemptId);
  final question = first.questions.single;
  check(
    !jsonEncode(first.questions).contains('correctOptionIds') &&
        !question.containsKey('correctAnswer') &&
        !question.containsKey('modelAnswer'),
    'no key',
  );
  final answers = {question['contentId'] as String: 'b'};
  await api.call('saveAssessmentAnswers', {
    'attemptId': attemptId,
    'answers': answers,
    'markedForReview': [],
  });
  check(
    (await api.attempt(attemptId)).answers.values.single == 'b',
    'resumed answers',
  );
  await api.call('submitAssessment', {
    'attemptId': attemptId,
    'answers': answers,
  });
  final result = await api.call('getAssessmentResult', {
    'attemptId': attemptId,
  });
  check(result['grading']['percent'] == 100, 'server score');
  stdout.writeln(
    'PASS discovery, attempt projection, answer save, resume, submission and released score',
  );

  await api.privacy('request', {'kind': 'deletion', 'confirm': true});

  check(
    !(await other.privacy('status'))['open'].contains('deletion'),
    'cross-account privacy',
  );
  try {
    await other.lesson(id);
    throw StateError('wrong grade');
  } on Failure catch (e) {
    check([403, 404].contains(e.status), 'denial');
  }
  api.transport.close();
  try {
    await api.lesson(id);
    throw StateError('closed session');
  } on Failure catch (e) {
    check(e.status == 401, 'logout');
  }
  other.transport.close();
  stdout.writeln(
    'PASS bookmarks, insights, inbox, membership, history, discovery, deletion review and account isolation',
  );
}
