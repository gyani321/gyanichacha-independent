import 'dart:async';
import 'dart:convert';
import 'dart:io';
import 'dart:math';

typedef JsonMap = Map<String, dynamic>;
JsonMap row(dynamic v) => v is JsonMap ? v : {};
List<JsonMap> rows(dynamic v) =>
    v is List ? v.whereType<JsonMap>().toList() : [];
String uuid() {
  final rng = Random.secure();
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'
      .split('')
      .map(
        (c) => c == 'x' || c == 'y'
            ? (c == 'x' ? rng.nextInt(16) : 8 + rng.nextInt(4)).toRadixString(
                16,
              )
            : c,
      )
      .join();
}

class Failure implements Exception {
  final int status;
  const Failure([this.status = 0]);
  @override
  String toString() => 'Request unavailable ($status)';
}

class MobileConfig {
  final Uri origin;
  final bool local;
  const MobileConfig._(this.origin, this.local);
  factory MobileConfig.resolve({
    required bool debug,
    required bool android,
    required bool usb,
    required String mode,
  }) {
    if (mode == 'demo' && debug) {
      final host = android && !usb ? '10.0.2.2' : '127.0.0.1';
      return MobileConfig._(Uri.parse('http://$host:3001'), true);
    }
    // Owner must pin a reviewed HTTPS host in source before the staging gate opens.
    const approvedHost = '';
    if (mode == 'staging' && approvedHost.isNotEmpty) {
      return MobileConfig._(Uri.https(approvedHost), false);
    }
    throw const Failure(403);
  }
}

abstract interface class Gateway {
  Future<JsonMap> call(String operation, [JsonMap data = const {}]);
  void close();
}

class Backend implements Gateway {
  final MobileConfig config;
  final Future<String?> Function(bool) token;
  final bool Function() current;
  final void Function() expired;
  Backend(this.config, this.token, this.current, this.expired);
  final _clients = <HttpClient>{};
  bool _closed = false;
  void _check() {
    if (_closed || !current()) throw const Failure(401);
  }

  @override
  void close() {
    _closed = true;
    for (final c in _clients) {
      c.close(force: true);
    }
  }

  @override
  Future<JsonMap> call(String operation, [JsonMap data = const {}]) async {
    if (!RegExp(r'^[a-zA-Z]+$').hasMatch(operation)) throw const Failure(400);
    for (final refresh in [false, true]) {
      _check();
      final client = HttpClient()
        ..connectionTimeout = const Duration(seconds: 7);
      _clients.add(client);
      try {
        Future<JsonMap> send() async {
          final bearer = await token(refresh);
          _check();
          if (bearer == null || bearer.isEmpty) throw const Failure(401);
          final request = await client.postUrl(
            config.origin.resolve('/api/backend/$operation'),
          );
          request.followRedirects = false;
          request.headers.contentType = ContentType.json;
          request.headers.set(
            HttpHeaders.authorizationHeader,
            'Bearer $bearer',
          );
          request.write(jsonEncode({'data': data}));
          final response = await request.close();
          if (response.statusCode != 200) throw Failure(response.statusCode);
          final bytes = <int>[];
          await for (final chunk in response) {
            if (bytes.length + chunk.length > 4000000) throw const Failure(413);
            bytes.addAll(chunk);
          }
          _check();
          final value = row(jsonDecode(utf8.decode(bytes)))['result'];
          if (value is! JsonMap) throw const Failure(502);
          return value;
        }

        return await send().timeout(const Duration(seconds: 20));
      } on Failure catch (e) {
        if (e.status == 401 && !refresh) continue;
        if (e.status == 401 && current() && !_closed) expired();
        rethrow;
      } catch (_) {
        throw const Failure();
      } finally {
        _clients.remove(client);
        client.close(force: true);
      }
    }
    throw const Failure(401);
  }
}

class Profile {
  final String board;
  final int grade;
  final String? stream;
  final String language;
  Profile(JsonMap data)
    : board = data['boardId'] as String,
      grade = data['grade'] as int,
      stream = data['streamId'] as String?,
      language = data['interfaceLanguage'] ?? 'en';
}

class Lesson {
  final String id, revision;
  final List<JsonMap> blocks;
  final bool bookmarked;
  final JsonMap data;
  Lesson(this.data)
    : id = data['contentId'] as String,
      revision = data['revisionId'] as String,
      blocks = rows(data['blocks']),
      bookmarked = data['bookmarked'] == true;
}

class Attempt {
  final String id;
  final int? expires;
  final List<JsonMap> questions;
  final JsonMap answers;
  final List<String> marked;
  Attempt(JsonMap r)
    : id = r['attemptId'] as String,
      expires = r['expiresAtMs'] as int?,
      questions = rows(r['questions']),
      answers = {...row(r['answers'])},
      marked = List<String>.from(r['markedForReview'] ?? []);
}

class StudentApi {
  final Gateway transport;
  StudentApi(this.transport);
  Future<JsonMap> call(String op, [JsonMap data = const {}]) =>
      transport.call(op, data);
  Future<Profile?> profile() async {
    final account = await call('getMyAccount');
    if (account['provisioned'] != true) {
      throw Failure(account['reason'] == 'not-provisioned' ? 428 : 403);
    }
    if (account['role'] != 'student' ||
        account['accountKind'] != 'adult-learner' ||
        account['accountStatus'] != 'active') {
      throw const Failure(403);
    }
    final state = await call('getOnboardingState');
    if (state['kind'] != 'adult') throw const Failure(403);
    return state['onboardingStatus'] == 'complete'
        ? Profile(row(state['academic']))
        : null;
  }

  Future<Lesson> lesson(String id) async =>
      Lesson(await call('getLearningResource', {'contentId': id}));
  Future<Attempt> attempt(String id) async =>
      Attempt(await call('getAssessmentAttempt', {'attemptId': id}));
  Future<JsonMap> report(String op, [JsonMap args = const {}]) =>
      call('studentInsights', {'op': op, ...args});
  Future<JsonMap> inbox(String action, [JsonMap args = const {}]) =>
      call('learningInbox', {'action': action, ...args});
  Future<JsonMap> privacy(String op, [JsonMap args = const {}]) =>
      call('accountPrivacy', {'op': op, ...args});
}
