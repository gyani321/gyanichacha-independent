// Standalone test with a loopback stub. Never supplies real tokens or changes application data.
import 'dart:async';
import 'dart:convert';
import 'dart:io';
import 'package:app/api.dart';

void require(bool b) {
  if (!b) throw StateError('Transport invariant failed');
}

Future<void> main() async {
  final server = await HttpServer.bind(
    InternetAddress.loopbackIPv4,
    3001,
    shared: false,
  );
  final config = MobileConfig.resolve(
    debug: true,
    android: false,
    usb: false,
    mode: 'demo',
  );
  final sent = <String>[];
  final auth = <bool>[];
  final slow = Completer<void>();
  int retired = 0;
  final client = Backend(
    config,
    (fresh) async {
      auth.add(fresh);
      return fresh ? 'fresh' : 'first';
    },
    () => true,
    () {
      retired++;
    },
  );
  server.listen((req) async {
    final op = req.uri.pathSegments.last;
    sent.add(op);
    await req.drain<void>();
    final reply = req.response;
    if (op == 'unauthorized' ||
        op == 'challenge' &&
            req.headers.value('authorization') == 'Bearer first') {
      reply.statusCode = 401;
    } else if (op == 'denied') {
      reply.statusCode = 403;
    } else if (op == 'busy') {
      reply.statusCode = 503;
    } else if (op == 'redirect') {
      reply.statusCode = 307;
      reply.headers.set('location', '/mustNotFollow');
    } else if (op == 'malformed') {
      reply.write('not JSON');
    } else if (op == 'slow') {
      slow.complete();
      return;
    } else {
      reply.write(
        jsonEncode({
          'result': {'ok': true},
        }),
      );
    }
    await reply.close();
  });
  Future<void> rejected(String name, int status) async {
    try {
      await client.call(name);
      throw StateError('Accepted rejected operation');
    } on Failure catch (e) {
      require(e.status == status);
    }
  }

  try {
    require(
      (await client.call('challenge'))['ok'] == true &&
          auth.join(',') == 'false,true',
    );
    await rejected('denied', 403);
    await rejected('busy', 503);
    await rejected('redirect', 307);
    await rejected('malformed', 0);
    await rejected('unauthorized', 401);
    require(
      retired == 1 &&
          sent.join(',') ==
              'challenge,challenge,denied,busy,redirect,malformed,unauthorized,unauthorized',
    );
    final response = rejected('slow', 0);
    await slow.future.timeout(const Duration(seconds: 5));
    client.close();
    await response.timeout(const Duration(seconds: 5));
    await rejected('denied', 401);
    await server.close(force: true);
    final offline = Backend(config, (_) async => 'fixture', () => true, () {});
    try {
      await offline.call('offline');
      throw StateError('Offline accepted');
    } on Failure catch (e) {
      require(e.status == 0);
    } finally {
      offline.close();
    }
    stdout.writeln(
      'PASS token retry, permanent expiry, denial, no ambiguous replay, redirect refusal, malformed body, cancellation, offline',
    );
  } finally {
    client.close();
    await server.close(force: true);
  }
}
