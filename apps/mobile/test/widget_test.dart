import 'dart:io';
import 'dart:ui' as ui;
import 'package:app/api.dart';
import 'package:app/main.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter/services.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';

class FakeIdentity implements Identity {
  String? event;
  @override
  Future<void> signInWithEmailAndPassword({
    required String email,
    required String password,
  }) async {
    event = 'signIn';
  }

  @override
  Future<void> createUserWithEmailAndPassword({
    required String email,
    required String password,
  }) async {
    event = 'create';
  }

  @override
  Future<void> sendPasswordResetEmail({required String email}) async {
    event = 'reset';
  }

  @override
  Future<void> verify() async {
    event = 'verify';
  }

  @override
  Future<void> reload() async {
    event = 'reload';
  }
}

class Fixture implements Gateway {
  final operations = <String>[];
  final payloads = <JsonMap>[];
  bool denied = false;
  @override
  void close() => denied = true;
  @override
  Future<JsonMap> call(String operation, [JsonMap data = const {}]) async {
    operations.add(operation);
    payloads.add(data);
    if (denied) throw const Failure(403);
    switch (operation) {
      case 'getMyAccount':
        return {
          'provisioned': true,
          'role': 'student',
          'accountKind': 'adult-learner',
          'accountStatus': 'active',
        };
      case 'getOnboardingState':
        return {
          'kind': 'adult',
          'onboardingStatus': 'complete',
          'academic': {'boardId': 'cbse', 'grade': 6},
        };
      case 'getOnboardingCatalogue':
        return {
          'boards': [
            {'id': 'cbse', 'nameEn': 'CBSE'},
          ],
          'gradeConfigs': [
            {'boardId': 'cbse', 'grade': 6, 'streamIds': []},
          ],
          'streams': [],
        };
      case 'getContinueLearning':
        return {
          'continueLearning': {
            'contentId': 'sample',
            'titleEn': 'Equivalent fractions',
            'titleHi': 'समतुल्य भिन्न',
          },
        };
      case 'getMyLearningSubjects':
        return {
          'subjects': [
            {
              'nameEn': 'Mathematics',
              'nameHi': 'गणित',
              'subjectId': 'math',
              'curriculumId': 'demo',
              'progressPercent': null,
            },
          ],
        };
      case 'getLearningResource':
        return {
          'contentId': 'sample',
          'revisionId': 'r1',
          'titleEn': 'Equivalent fractions',
          'titleHi': 'समतुल्य भिन्न',
          'blocks': [
            {
              'type': 'paragraph',
              'text':
                  'Fold a sheet into four equal parts. Compare two quarters with one half.',
            },
          ],
          'progress': {'state': 'in_progress'},
          'bookmarked': false,
        };
      case 'getGamificationSummary':
        return {
          'xpTotal': 0,
          'coinBalance': 0,
          'currentStreak': 0,
          'levelName': 'Starter',
          'earnedBadges': [],
        };
      case 'learningInbox':
        return {'unread': 0, 'items': [], 'more': false};
      case 'accountPrivacy':
        return {'open': []};
      case 'getMembership':
        return {
          'status': 'free',
          'balance': 0,
          'plans': [],
          'grants': [],
          'rows': [],
        };
      case 'studentBilling':
        return {'orders': []};
      case 'listAvailableAssessments':
      case 'listMyAttempts':
        return {'items': []};
      case 'studentInsights':
        if (data['op'] == 'read') {
          final summary = await call(operation, {'op': 'view'});
          return {
            'summary': summary,
            'kind': 'weekly',
            'created': 1796630400000,
          };
        }
        return {
          'items': [],
          'summary': {
            'days': 0,
            'lessons': 0,
            'chapters': 0,
            'graded': 0,
            'daily': [],
          },
          'context': {'board': 'CBSE', 'grade': 6},
          'period': {'from': '2026-12-01', 'to': '2026-12-07'},
          'coverage': 0,
          'total': 1,
          'xp': 0,
          'performance': [
            {'name': 'Mathematics', 'done': 0, 'total': 1, 'n': 0},
          ],
        };
      case 'completeOnboarding':
      case 'updateLearningProgress':
      case 'recordStudySession':
      case 'createBookmark':
      case 'saveAssessmentAnswers':
        return {};
      default:
        throw StateError(operation);
    }
  }
}

final capture = GlobalKey();
Future<void> show(
  WidgetTester tester,
  Fixture fixture,
  Widget child, {
  bool hi = false,
  double scale = 1,
  double width = 390,
}) async {
  tester.view.physicalSize = Size(width, 844);
  tester.view.devicePixelRatio = 1;
  addTearDown(tester.view.reset);
  await tester.pumpWidget(
    RepaintBoundary(
      key: capture,
      child: MaterialApp(
        debugShowCheckedModeBanner: false,
        theme: brandTheme(),
        locale: Locale(hi ? 'hi' : 'en'),
        supportedLocales: const [Locale('en'), Locale('hi')],
        localizationsDelegates: GlobalMaterialLocalizations.delegates,
        builder: (c, view) => MediaQuery(
          data: MediaQuery.of(c).copyWith(textScaler: TextScaler.linear(scale)),
          child: Scope(
            api: StudentApi(fixture),
            signOut: () {},
            toggle: () {},
            child: view!,
          ),
        ),
        home: child,
      ),
    ),
  );
  await tester.runAsync(() async {
    await precacheImage(
      const AssetImage('assets/brand.png'),
      tester.element(find.byType(Scaffold).first),
    );
  });
  await tester.pumpAndSettle();
  expect(tester.takeException(), isNull);
}

Future<void> shot(WidgetTester tester, String name) async {
  if (!const bool.fromEnvironment('CAPTURE')) return;
  await tester.runAsync(() async {
    final box =
        capture.currentContext!.findRenderObject() as RenderRepaintBoundary;
    final image = await box.toImage(pixelRatio: 1.5);
    final data = await image.toByteData(format: ui.ImageByteFormat.png);
    image.dispose();
    final dir = Directory('../../docs/screenshots/phase-12')
      ..createSync(recursive: true);
    await File(
      '${dir.path}/$name.png',
    ).writeAsBytes(data!.buffer.asUint8List());
  });
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  setUpAll(() async {
    for (final name in ['Inter', 'Devanagari', 'Lora']) {
      final loader = FontLoader(name)
        ..addFont(rootBundle.load('assets/$name.ttf'));
      await loader.load();
    }
    if (const bool.fromEnvironment('CAPTURE')) {
      final icons = FontLoader('MaterialIcons')
        ..addFont(rootBundle.load('fonts/MaterialIcons-Regular.otf'));
      await icons.load();
    }
  });
  test('no release demo or unapproved host', () {
    for (final mode in ['demo', 'staging', 'production']) {
      expect(
        () => MobileConfig.resolve(
          debug: false,
          android: true,
          usb: false,
          mode: mode,
        ),
        throwsA(isA<Failure>()),
      );
    }
    expect(
      MobileConfig.resolve(
        debug: true,
        android: true,
        usb: false,
        mode: 'demo',
      ).origin.host,
      '10.0.2.2',
    );
    expect(
      MobileConfig.resolve(
        debug: true,
        android: true,
        usb: true,
        mode: 'demo',
      ).origin.host,
      '127.0.0.1',
    );
  });
  test('reject stale sessions before token lookup', () async {
    final gateway = Backend(
      MobileConfig.resolve(
        debug: true,
        android: false,
        usb: false,
        mode: 'demo',
      ),
      (_) async => fail('stale token'),
      () => false,
      () {},
    );
    await expectLater(gateway.call('getMyAccount'), throwsA(isA<Failure>()));
  });
  test('resume adult profile from authoritative state', () async {
    final api = StudentApi(Fixture());
    expect((await api.profile())!.grade, 6);
  });
  for (final grade in [2, 6, 8, 11]) {
    testWidgets('grade $grade navigation and layout', (tester) async {
      final f = Fixture(), hi = grade == 2 || grade == 8;
      await show(
        tester,
        f,
        Home(Profile({'grade': grade, 'boardId': 'cbse'})),
        hi: hi,
        width: grade == 11 ? 740 : 390,
      );
      expect(
        find.text(hi ? 'समतुल्य भिन्न' : 'Equivalent fractions'),
        findsOneWidget,
      );
      await shot(tester, 'home-$grade');
      await tester.tap(find.text(hi ? 'पढ़ाई' : 'Study'));
      await tester.pumpAndSettle();
      expect(find.text(hi ? 'गणित' : 'Mathematics'), findsOneWidget);
      await tester.tap(find.text(hi ? 'अन्य' : 'More'));
      await tester.pumpAndSettle();
      expect(find.text(hi ? 'एआई शिक्षक' : 'AI Tutor'), findsOneWidget);
    });
  }
  testWidgets('phone learner reading and bookmarks', (tester) async {
    final f = Fixture();
    await show(tester, f, const Reader('sample'));
    await shot(tester, 'lesson');
    await tester.tap(find.text('Bookmark'));
    await tester.pumpAndSettle();
    expect(f.operations, contains('createBookmark'));
    await tester.tap(find.text('Mark complete'));
    await tester.pumpAndSettle();
    expect(f.payloads.any((r) => r['action'] == 'completed'), isTrue);
    await tester.pumpWidget(const SizedBox());
  });
  testWidgets('denied content hides payload and permits manual retry', (
    tester,
  ) async {
    final f = Fixture()..denied = true;
    await show(tester, f, const Reader('sample'));
    expect(find.text('Equivalent fractions'), findsNothing);
    f.denied = false;
    await tester.tap(find.text('Retry'));
    await tester.pumpAndSettle();
    expect(find.text('Equivalent fractions'), findsOneWidget);
    await tester.pumpWidget(const SizedBox());
  });
  testWidgets('assessment saves on navigation without grading', (tester) async {
    final f = Fixture();
    final a = Attempt({
      'attemptId': 'a',
      'questions': [
        {
          'contentId': 'q',
          'questionType': 'single_mcq',
          'statementEn': 'Which equals one half?',
          'options': [
            {'id': 'a', 'labelEn': 'Two quarters'},
            {'id': 'b', 'labelEn': 'One quarter'},
          ],
        },
        {
          'contentId': 'q2',
          'questionType': 'true_false',
          'statementEn': 'One half equals two quarters.',
        },
      ],
    });
    await show(tester, f, Scaffold(body: SafeArea(child: Take(a))));
    await tester.tap(find.text('Two quarters'));
    await tester.pumpAndSettle();
    await shot(tester, 'assessment');
    await tester.tap(find.text('Save & next'));
    await tester.pumpAndSettle();
    expect(f.operations.single, 'saveAssessmentAnswers');
    expect(f.payloads.single['answers'], {'q': 'a'});
    expect(find.text('True'), findsOneWidget);
  });
  testWidgets(
    'analytics, reports, privacy, inbox and membership render at larger text',
    (tester) async {
      for (final view in [
        const Insights(),
        const Reports(),
        const Privacy(),
        const Inbox(),
        const Membership(),
      ]) {
        await show(tester, Fixture(), view, scale: 1.25);
        if (view is Insights) await shot(tester, 'activity');
      }
    },
  );

  testWidgets(
    'sign-in, password reset, adult registration and verification controls',
    (tester) async {
      final auth = FakeIdentity(), f = Fixture();
      await show(tester, f, AuthGate(auth, null, () {}));
      await shot(tester, 'login');
      await tester.enterText(
        find.byType(TextField).first,
        'synthetic@example.test',
      );
      await tester.enterText(find.byType(TextField).last, 'test only');
      Future<void> press(String text) async {
        final item = find.text(text);
        await tester.ensureVisible(item);
        await tester.pumpAndSettle();
        await tester.tap(item);
        await tester.pumpAndSettle();
      }

      await press('Sign in');
      expect(auth.event, 'signIn');
      await press('Reset password');
      expect(auth.event, 'reset');
      await press('Create account');
      expect(find.text('Register'), findsNothing);
      await tester.tap(find.byType(Checkbox));
      await tester.pumpAndSettle();
      await press('Register');
      expect(auth.event, 'create');
      await show(tester, f, AuthGate(auth, false, () {}));
      await press('Send verification');
      expect(auth.event, 'verify');
      await press('Check verification');
      expect(auth.event, 'reload');
    },
  );
  testWidgets('catalogue drives academic submission', (tester) async {
    final f = Fixture();
    bool done = false;
    await show(tester, f, Onboard(() => done = true));
    await tester.tap(find.byType(DropdownButtonFormField<String>).first);
    await tester.pumpAndSettle();
    await tester.tap(find.text('CBSE').last);
    await tester.pumpAndSettle();
    await tester.tap(find.byType(DropdownButtonFormField<int>));
    await tester.pumpAndSettle();
    await tester.tap(find.text('6').last);
    await tester.pumpAndSettle();
    await tester.tap(find.text('Continue'));
    await tester.pumpAndSettle();
    expect(done, isTrue);
    expect(f.payloads.last['profile']['grade'], 6);
  });
  testWidgets('no off-line or stale graded writes after timer ends', (
    tester,
  ) async {
    final f = Fixture();
    final a = Attempt({
      'attemptId': 'a',
      'expiresAtMs': 1,
      'questions': [
        {
          'contentId': 'q',
          'questionType': 'true_false',
          'statementEn': 'Review',
        },
      ],
    });
    await show(tester, f, Scaffold(body: SafeArea(child: Take(a))));
    expect(find.textContaining('estimate'), findsOneWidget);
    expect(f.operations, isEmpty);
    await tester.pumpWidget(const SizedBox());
  });
  for (final type in [
    'multiple_mcq',
    'numerical',
    'fill_blank',
    'short_answer',
    'long_answer',
  ]) {
    testWidgets('restores and saves $type', (tester) async {
      final f = Fixture();
      final dynamic answer = type == 'multiple_mcq'
          ? ['opt']
          : type == 'numerical'
          ? 2
          : 'Sample';
      final a = Attempt({
        'attemptId': 'a',
        'answers': {'q': answer},
        'questions': [
          {
            'contentId': 'q',
            'questionType': type,
            'statementEn': 'Example',
            'options': [
              {'id': 'opt', 'labelEn': 'Example choice'},
            ],
          },
        ],
      });
      await show(tester, f, Scaffold(body: SafeArea(child: Take(a))));
      await tester.tap(find.text('Save'));
      await tester.pumpAndSettle();
      expect(f.payloads.single['answers']['q'], answer);
      expect(f.payloads.single.containsKey('score'), isFalse);
    });
  }
  for (final hi in [false, true]) {
    testWidgets('native report and reauthorized PDF handoff hi=$hi', (
      tester,
    ) async {
      final f = Fixture();
      Uint8List? output;
      final messenger =
          TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger;
      messenger.setMockMethodCallHandler(files, (call) async {
        output = call.arguments['data'];
        return null;
      });
      addTearDown(() => messenger.setMockMethodCallHandler(files, null));
      await show(tester, f, const Sheet('fixture'), hi: hi);
      await shot(tester, hi ? 'report-hi' : 'report-en');
      await tester.tap(find.text(hi ? 'PDF सहेजें' : 'Save PDF'));
      await tester.pumpAndSettle();
      await tester.tap(find.text(hi ? 'पुष्टि करें' : 'Confirm'));
      await tester.pumpAndSettle();
      for (int i = 0; i < 30 && output == null; i++) {
        await tester.runAsync(
          () => Future<void>.delayed(const Duration(milliseconds: 100)),
        );
        await tester.pump();
      }
      expect(f.payloads.where((r) => r['op'] == 'read').length, 2);
      expect(output, isNotNull);
      expect(String.fromCharCodes(output!.take(5)), '%PDF-');
    });
  }
}
