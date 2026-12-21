part of '../main.dart';

abstract interface class Identity {
  Future<void> signInWithEmailAndPassword({
    required String email,
    required String password,
  });
  Future<void> createUserWithEmailAndPassword({
    required String email,
    required String password,
  });
  Future<void> sendPasswordResetEmail({required String email});
  Future<void> verify();
  Future<void> reload();
}

class FirebaseIdentity implements Identity {
  final FirebaseAuth auth;
  FirebaseIdentity(this.auth);
  @override
  Future<void> signInWithEmailAndPassword({
    required String email,
    required String password,
  }) async {
    await auth.signInWithEmailAndPassword(email: email, password: password);
  }

  @override
  Future<void> createUserWithEmailAndPassword({
    required String email,
    required String password,
  }) async {
    await auth.createUserWithEmailAndPassword(email: email, password: password);
  }

  @override
  Future<void> sendPasswordResetEmail({required String email}) =>
      auth.sendPasswordResetEmail(email: email);
  @override
  Future<void> verify() async {
    await auth.currentUser?.sendEmailVerification();
  }

  @override
  Future<void> reload() async {
    await auth.currentUser?.reload();
    await auth.currentUser?.getIdToken(true);
  }
}

// Native Google credentials may only be supplied by an approved platform adapter.
abstract interface class GoogleCredentialSource {
  Future<OAuthCredential> authorize();
}

class AuthGate extends StatefulWidget {
  final Identity auth;
  final bool? user;
  final VoidCallback refresh;
  const AuthGate(this.auth, this.user, this.refresh, {super.key});
  @override
  State<AuthGate> createState() => _AuthState();
}

class _AuthState extends State<AuthGate> {
  final email = TextEditingController(), password = TextEditingController();
  bool signup = false, adult = false;
  String notice = '';
  @override
  void dispose() {
    email.dispose();
    password.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext c) {
    final user = widget.user, a = widget.auth, t = c.t;
    if (user == null) {
      return page(
        c,
        'GyaniChacha',
        stack([
          Center(
            child: Image.asset(
              'assets/brand.png',
              height: 76,
              semanticLabel: 'GyaniChacha',
            ),
          ),
          title(
            signup
                ? t('Create account', 'खाता बनाएँ')
                : t('Welcome back', 'फिर मिलकर खुशी हुई'),
          ),
          Text(
            t(
              'Restricted pilot • Synthetic adults only',
              'सीमित परीक्षण • केवल काल्पनिक वयस्क खाते',
            ),
          ),
          TextField(
            controller: email,
            keyboardType: TextInputType.emailAddress,
            decoration: InputDecoration(labelText: t('Email', 'ईमेल')),
          ),
          TextField(
            controller: password,
            obscureText: true,
            enableSuggestions: false,
            autocorrect: false,
            decoration: InputDecoration(labelText: t('Password', 'पासवर्ड')),
          ),
          if (signup)
            CheckboxListTile(
              value: adult,
              onChanged: (v) => setState(() => adult = v!),
              title: Text(
                t(
                  'I am 18 or older and accept the pilot terms.',
                  'मैं 18 वर्ष या अधिक का हूँ और शर्तें स्वीकार करता हूँ।',
                ),
              ),
            ),
          if (!signup || adult)
            ActionButton(
              signup ? t('Register', 'पंजीकरण') : t('Sign in', 'साइन इन'),
              () async {
                if (signup) {
                  await a.createUserWithEmailAndPassword(
                    email: email.text.trim(),
                    password: password.text,
                  );
                } else {
                  await a.signInWithEmailAndPassword(
                    email: email.text.trim(),
                    password: password.text,
                  );
                }
              },
            ),
          TextButton(
            onPressed: () => setState(() => signup = !signup),
            child: Text(
              signup
                  ? t('Use existing account', 'पुराना खाता')
                  : t('Create account', 'खाता बनाएँ'),
            ),
          ),
          if (!signup)
            ActionButton(t('Reset password', 'पासवर्ड बदलें'), () async {
              await a.sendPasswordResetEmail(email: email.text.trim());
              if (mounted) {
                setState(
                  () => notice = t(
                    'Check the test inbox.',
                    'परीक्षण इनबॉक्स देखें।',
                  ),
                );
              }
            }),
          Text(notice),
          Text(
            t(
              'Google sign-in awaits approval.',
              'Google साइन इन की अनुमति लंबित है।',
            ),
          ),
          policy(c),
        ]),
      );
    }
    if (!user) {
      return page(
        c,
        'GyaniChacha',
        stack([
          title(t('Verify your email', 'ईमेल सत्यापित करें')),
          ActionButton(t('Send verification', 'सत्यापन भेजें'), () async {
            await a.verify();
            if (mounted) {
              setState(
                () => notice = t(
                  'Check the test inbox.',
                  'परीक्षण इनबॉक्स देखें।',
                ),
              );
            }
          }),
          Text(notice),
          ActionButton(t('Check verification', 'सत्यापन जाँचें'), () async {
            await a.reload();
            if (mounted) widget.refresh();
          }),
        ]),
      );
    }
    return Load<Profile?>(
      () async {
        try {
          return await c.api.profile();
        } on Failure catch (e) {
          if (e.status == 428) return Profile({'boardId': '', 'grade': 0});
          rethrow;
        }
      },
      (profile, reload) {
        if (profile == null) return Onboard(reload);
        if (profile.grade == 0) {
          return page(
            c,
            'GyaniChacha',
            stack([
              policy(c),
              ActionButton(
                t(
                  'Confirm adult student account',
                  'वयस्क विद्यार्थी खाता पुष्टि करें',
                ),
                () async {
                  if (!await confirm(
                        c,
                        t(
                          'Are you at least 18?',
                          'क्या आपकी उम्र कम से कम 18 वर्ष है?',
                        ),
                      ) ||
                      !c.mounted) {
                    return;
                  }
                  await c.api.call('requestAccountProvisioning', {
                    'accountType': 'adult-learner',
                    'adultConfirmed': true,
                    'interfaceLanguage': c.hi ? 'hi' : 'en',
                  });
                  reload();
                },
              ),
            ]),
          );
        }
        return Home(profile);
      },
    );
  }
}

class Onboard extends StatefulWidget {
  final VoidCallback done;
  const Onboard(this.done, {super.key});
  @override
  State<Onboard> createState() => _OnboardState();
}

class _OnboardState extends State<Onboard> {
  String? board, stream;
  int? grade;
  String language = 'en';
  @override
  Widget build(BuildContext c) => page(
    c,
    c.t('Your studies', 'आपकी पढ़ाई'),
    Load<JsonMap>(() => c.api.call('getOnboardingCatalogue'), (data, _) {
      final grades = rows(
        data['gradeConfigs'],
      ).where((r) => r['boardId'] == board);
      final streams = grades
          .where((r) => r['grade'] == grade)
          .expand((r) => r['streamIds'] as List)
          .toSet();
      return stack([
        dropdown(
          c.t('Board', 'बोर्ड'),
          board,
          {
            for (final r in rows(data['boards']))
              r['id'] as String: c.label(r, 'name'),
          },
          (v) => setState(() {
            board = v;
            grade = null;
            stream = null;
          }),
        ),
        if (board != null)
          dropdown(
            c.t('Class', 'कक्षा'),
            grade,
            {for (final g in grades) g['grade'] as int: '${g['grade']}'},
            (v) => setState(() {
              grade = v;
              stream = null;
            }),
          ),
        if (streams.isNotEmpty)
          dropdown(c.t('Stream', 'संकाय'), stream, {
            for (final r in rows(data['streams']))
              if (streams.contains(r['id']))
                r['id'] as String: c.label(r, 'name'),
          }, (v) => setState(() => stream = v)),
        dropdown(c.t('Learning language', 'अध्ययन भाषा'), language, {
          'en': 'English',
          'hi': 'हिंदी',
          'both': 'English + हिंदी',
        }, (v) => setState(() => language = v)),
        if (grade != null && (streams.isEmpty || stream != null))
          ActionButton(c.t('Continue', 'आगे बढ़ें'), () async {
            await c.api.call('completeOnboarding', {
              'profile': {
                'learningProgram': 'school',
                'boardId': board,
                'grade': grade,
                'streamId': stream,
                'interfaceLanguage': c.hi ? 'hi' : 'en',
                'contentLanguages': language == 'both'
                    ? ['en', 'hi']
                    : [language],
                'learningPreferences': [],
              },
            });
            widget.done();
          }),
      ]);
    }),
  );
}

Widget dropdown<T>(
  String label,
  T? value,
  Map<T, String> items,
  ValueChanged<T> changed,
) => DropdownButtonFormField<T>(
  key: ValueKey((label, value)),
  initialValue: value,
  isExpanded: true,
  decoration: InputDecoration(labelText: label),
  items: [
    for (final e in items.entries)
      DropdownMenuItem(value: e.key, child: Text(e.value)),
  ],
  onChanged: (v) {
    if (v != null) changed(v);
  },
);
