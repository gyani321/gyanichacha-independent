import 'package:material_ui/material_ui.dart';
import 'dart:async';
import 'dart:convert';
import 'dart:io';
import 'dart:ui' as ui;
import 'package:flutter/foundation.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter/services.dart';

import 'package:firebase_core/firebase_core.dart';
import 'package:firebase_auth/firebase_auth.dart';
import 'package:url_launcher/url_launcher.dart';
import 'package:pdf/widgets.dart' as pdf;
import 'api.dart';
part 'features/auth.dart';
part 'features/learn.dart';
part 'features/exams.dart';
part 'features/insights.dart';
part 'features/account.dart';

const forest = Color(0xff193629),
    ivory = Color(0xfff5f0e6),
    sage = Color(0xffe4e8d9),
    copper = Color(0xffa66b40),
    ink = Color(0xff191c18),
    deep = Color(0xff112219);
void main() {
  WidgetsFlutterBinding.ensureInitialized();
  runApp(const App());
}

class App extends StatefulWidget {
  const App({super.key});
  @override
  State<App> createState() => _AppState();
}

class _AppState extends State<App> with WidgetsBindingObserver {
  bool hindi = false, paused = false, failed = false;
  FirebaseAuth? auth;
  User? user;
  StudentApi? api;
  MobileConfig? config;
  StreamSubscription<User?>? changes;
  int generation = 0;
  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    boot();
  }

  Future<void> boot() async {
    try {
      final env = MobileConfig.resolve(
        debug: kDebugMode,
        android: Platform.isAndroid,
        usb: const bool.fromEnvironment('USB'),
        mode: const String.fromEnvironment('ENV', defaultValue: 'demo'),
      );
      config = env;
      final app = await Firebase.initializeApp(
        options: env.local
            ? FirebaseOptions(
                apiKey: 'demo-api-key',
                appId: Platform.isIOS
                    ? '1:123456789:ios:123456789abcdef0'
                    : '1:123456789:android:123456789abcdef0',
                iosBundleId: Platform.isIOS ? 'com.gyanichacha.app' : null,
                messagingSenderId: '123456789',
                projectId: 'demo-gyanichacha',
              )
            : null,
      );
      if (app.options.projectId !=
          (env.local ? 'demo-gyanichacha' : 'gyanichacha-913e9')) {
        throw const Failure();
      }
      final instance = FirebaseAuth.instanceFor(app: app);
      if (env.local) {
        await instance.useAuthEmulator(
          env.origin.host,
          9099,
          automaticHostMapping: false,
        );
      }
      if (!mounted) return;
      auth = instance;
      changes = instance.authStateChanges().listen(
        bind,
        onError: (_) => bind(null),
      );
    } catch (_) {
      if (mounted) setState(() => failed = true);
    }
  }

  void bind(User? next) {
    if (!mounted) return;
    api?.transport.close();
    final epoch = ++generation;
    user = next;
    api = next == null
        ? null
        : StudentApi(
            Backend(
              config!,
              next.getIdToken,
              () =>
                  mounted &&
                  generation == epoch &&
                  auth?.currentUser?.uid == next.uid,
              () {
                unawaited(auth!.signOut());
              },
            ),
          );
    setState(() {});
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.paused ||
        state == AppLifecycleState.hidden) {
      paused = true;
      bind(null);
    } else if (state == AppLifecycleState.resumed && paused) {
      paused = false;
      bind(auth?.currentUser);
    }
  }

  @override
  void dispose() {
    generation++;
    changes?.cancel();
    api?.transport.close();
    WidgetsBinding.instance.removeObserver(this);
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final lang = hindi ? 'hi' : 'en';
    return MaterialApp(
      key: ValueKey(generation),
      debugShowCheckedModeBanner: false,
      title: 'GyaniChacha',
      locale: Locale(lang),
      supportedLocales: const [Locale('en'), Locale('hi')],
      localizationsDelegates: GlobalMaterialLocalizations.delegates,
      theme: brandTheme(),
      builder: (context, child) => Scope(
        api: api,
        signOut: () => auth?.signOut(),
        toggle: () => setState(() => hindi = !hindi),
        child: child!,
      ),
      home: failed
          ? const Scaffold(
              body: Center(
                child: Text('Configuration unavailable · सेवा अनुपलब्ध'),
              ),
            )
          : paused || auth == null || generation == 0
          ? const Splash()
          : AuthGate(
              FirebaseIdentity(auth!),
              user?.emailVerified,
              () => bind(auth!.currentUser),
            ),
    );
  }
}

ThemeData brandTheme() => ThemeData(
  fontFamily: 'Inter',
  fontFamilyFallback: const ['Devanagari'],
  useMaterial3: true,
  scaffoldBackgroundColor: ivory,
  colorScheme: ColorScheme.fromSeed(
    seedColor: forest,
    primary: forest,
    secondary: copper,
    surface: Colors.white,
    onSurface: ink,
  ),
  inputDecorationTheme: const InputDecorationTheme(
    border: OutlineInputBorder(),
    filled: true,
    fillColor: Colors.white,
  ),
  appBarTheme: const AppBarTheme(backgroundColor: ivory, foregroundColor: deep),
  filledButtonTheme: FilledButtonThemeData(
    style: FilledButton.styleFrom(minimumSize: const Size(48, 50)),
  ),
);

class Scope extends InheritedWidget {
  final StudentApi? api;
  final VoidCallback signOut, toggle;
  const Scope({
    super.key,
    required this.api,
    required this.signOut,
    required this.toggle,
    required super.child,
  });
  @override
  bool updateShouldNotify(Scope oldWidget) => oldWidget.api != api;
}

extension Ui on BuildContext {
  Scope get scope => dependOnInheritedWidgetOfExactType<Scope>()!;
  StudentApi get api => scope.api!;
  bool get hi => Localizations.localeOf(this).languageCode == 'hi';
  String t(String en, String hindi) => hi ? hindi : en;
  String label(JsonMap d, [String key = 'title']) =>
      '${(hi ? d['${key}Hi'] : null) ?? d['${key}En'] ?? d[key] ?? d['name'] ?? '—'}';
  Future<void> go(Widget page) =>
      Navigator.of(this).push<void>(MaterialPageRoute(builder: (_) => page));
  String error(Object? e) => e is Failure && [401, 403, 404].contains(e.status)
      ? t(
          'Access unavailable. Check your account and permissions.',
          'पहुँच उपलब्ध नहीं है। खाता और अनुमति जाँचें।',
        )
      : e is Failure && e.status == 429
      ? t('Please wait before trying again.', 'कुछ देर बाद प्रयास करें।')
      : t(
          'Could not complete. Check your connection and details.',
          'कनेक्शन और विवरण जाँचें।',
        );
}

class Splash extends StatelessWidget {
  const Splash({super.key});
  @override
  Widget build(BuildContext context) => Scaffold(
    body: Center(
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          Image.asset(
            'assets/brand.png',
            width: 84,
            semanticLabel: 'GyaniChacha',
          ),
          const SizedBox(height: 20),
          const CircularProgressIndicator(),
        ],
      ),
    ),
  );
}

Widget title(String label) => Padding(
  padding: const EdgeInsets.only(top: 12, bottom: 6),
  child: Text(
    label,
    style: const TextStyle(
      fontFamily: 'Lora',
      fontFamilyFallback: ['Devanagari'],
      fontSize: 21,
      fontWeight: FontWeight.bold,
      color: forest,
    ),
  ),
);
Widget tile(
  String text, {
  String? detail,
  IconData? icon,
  VoidCallback? tap,
  Widget? end,
}) => Card(
  elevation: 0,
  margin: const EdgeInsets.symmetric(vertical: 4),
  child: ListTile(
    contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 5),
    leading: icon == null ? null : Icon(icon, color: forest),
    title: Text(text, style: const TextStyle(fontWeight: FontWeight.w600)),
    subtitle: detail == null ? null : Text(detail),
    onTap: tap,
    trailing: end ?? (tap != null ? const Icon(Icons.chevron_right) : null),
  ),
);
Widget stack(List<Widget> children) => Column(
  crossAxisAlignment: CrossAxisAlignment.stretch,
  spacing: 10,
  children: children,
);
Widget empty(BuildContext c) =>
    Text(c.t('Nothing available yet.', 'अभी कुछ उपलब्ध नहीं है।'));
Widget page(BuildContext c, String name, Widget child, {Widget? bottom}) =>
    Scaffold(
      appBar: AppBar(
        title: Text(name),
        actions: [
          TextButton(
            onPressed: c.scope.toggle,
            child: Text(c.t('हिंदी', 'EN')),
          ),
          if (c.scope.api != null)
            IconButton(
              onPressed: c.scope.signOut,
              tooltip: c.t('Sign out', 'साइन आउट'),
              icon: const Icon(Icons.logout),
            ),
        ],
      ),
      bottomNavigationBar: bottom,
      body: SafeArea(
        child: Align(
          alignment: Alignment.topCenter,
          child: ConstrainedBox(
            constraints: const BoxConstraints(maxWidth: 720),
            child: SingleChildScrollView(
              padding: const EdgeInsets.fromLTRB(18, 10, 18, 36),
              child: stack([child]),
            ),
          ),
        ),
      ),
    );

class Load<T> extends StatefulWidget {
  final Future<T> Function() load;
  final Widget Function(T, VoidCallback) render;
  const Load(this.load, this.render, {super.key});
  @override
  State<Load<T>> createState() => _LoadState<T>();
}

class _LoadState<T> extends State<Load<T>> {
  late Future<T> future = widget.load();
  void refresh() {
    if (!mounted) return;
    final next = widget.load();
    setState(() {
      future = next;
    });
  }

  @override
  Widget build(BuildContext context) => FutureBuilder<T>(
    future: future,
    builder: (c, s) {
      if (s.connectionState != ConnectionState.done) {
        return Scaffold.maybeOf(context) == null
            ? const Splash()
            : const LinearProgressIndicator();
      }
      if (s.hasError) {
        final retry = stack([
          Text(c.error(s.error)),
          OutlinedButton(
            onPressed: refresh,
            child: Text(c.t('Retry', 'पुनः प्रयास')),
          ),
        ]);
        return Scaffold.maybeOf(c) == null
            ? page(c, 'GyaniChacha', retry)
            : retry;
      }
      return widget.render(s.data as T, refresh);
    },
  );
}

class ActionButton extends StatefulWidget {
  final String text;
  final Future<void> Function() run;
  const ActionButton(this.text, this.run, {super.key});
  @override
  State<ActionButton> createState() => _ActionState();
}

class _ActionState extends State<ActionButton> {
  bool busy = false;
  @override
  Widget build(BuildContext context) => FilledButton(
    onPressed: busy
        ? null
        : () async {
            setState(() => busy = true);
            try {
              await widget.run();
            } catch (e) {
              if (context.mounted) {
                ScaffoldMessenger.of(
                  context,
                ).showSnackBar(SnackBar(content: Text(context.error(e))));
              }
            } finally {
              if (mounted) setState(() => busy = false);
            }
          },
    child: Text(busy ? '…' : widget.text),
  );
}

Future<bool> confirm(BuildContext c, String text) async =>
    await showDialog<bool>(
      context: c,
      builder: (ctx) => AlertDialog(
        title: Text(text),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(ctx, false),
            child: Text(c.t('Cancel', 'रद्द करें')),
          ),
          FilledButton(
            onPressed: () => Navigator.pop(ctx, true),
            child: Text(c.t('Confirm', 'पुष्टि करें')),
          ),
        ],
      ),
    ) ??
    false;
