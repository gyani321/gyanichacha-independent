part of '../main.dart';

class Home extends StatefulWidget {
  final Profile profile;
  const Home(this.profile, {super.key});
  @override
  State<Home> createState() => _HomeState();
}

class _HomeState extends State<Home> {
  int tab = 0, epoch = 0;
  @override
  Widget build(BuildContext c) {
    final t = c.t, g = widget.profile.grade, band = (g - 1) ~/ 3;
    final tabs = [
      t('Home', 'होम'),
      t('Study', 'पढ़ाई'),
      t('Tests', 'परीक्षा'),
      t('More', 'अन्य'),
    ];
    final icons = [
      Icons.dashboard_outlined,
      Icons.menu_book,
      Icons.assignment_outlined,
      Icons.grid_view,
    ];
    final theme = [
      t('Little Explorers', 'नन्हे खोजी'),
      t('Young Explorers', 'युवा खोजी'),
      t('Knowledge Champions', 'ज्ञान चैंपियन'),
      t('Future Achievers', 'भविष्य के विजेता'),
    ][band];
    Future<void> open(Widget w) async {
      await c.go(w);
      if (mounted) setState(() => epoch++);
    }

    final views = [
      stack([
        Container(
          padding: EdgeInsets.all(g < 4 ? 24 : 18),
          decoration: BoxDecoration(
            color: [
              forest,
              const Color(0xff245641),
              const Color(0xff244034),
              deep,
            ][band],
            borderRadius: BorderRadius.circular(
              [32, 24, 18, 12][band].toDouble(),
            ),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  Image.asset(
                    'assets/brand.png',
                    height: 44,
                    excludeFromSemantics: true,
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Text(
                      theme,
                      style: const TextStyle(
                        color: sage,
                        fontWeight: FontWeight.bold,
                      ),
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 24),
              Text(
                t('Ready to learn?', 'आज क्या पढ़ें?'),
                style: TextStyle(
                  color: ivory,
                  fontWeight: FontWeight.bold,
                  fontSize: g < 4 ? 30 : 24,
                ),
              ),
              Text(
                '${widget.profile.board.toUpperCase()}  ·  ${t("Class", "कक्षा")} $g  ${widget.profile.stream ?? ""}',
                style: const TextStyle(color: sage),
              ),
            ],
          ),
        ),
        Load<JsonMap>(() => c.api.call('getContinueLearning'), (v, _) {
          final item = row(v['continueLearning']);
          if (item.isEmpty) {
            return FilledButton.icon(
              onPressed: () => setState(() => tab = 1),
              icon: const Icon(Icons.menu_book),
              label: Text(t('Explore subjects', 'विषय देखें')),
            );
          }
          return tile(
            c.label(item),
            detail: t('Continue learning', 'पढ़ाई जारी रखें'),
            icon: Icons.play_circle,
            tap: () => open(Reader(item['contentId'])),
          );
        }),
        Load<JsonMap>(
          () => c.api.call('getGamificationSummary'),
          (s, _) => tile(
            '${s['xpTotal']} XP   ·   ${s['coinBalance']} GyaniCoins',
            detail: g < 4
                ? t('My achievements', 'मेरी उपलब्धियाँ')
                : '${s['levelName']}  ·  ${s['currentStreak']} ${t("days", "दिन")}',
            tap: () => open(const Rewards()),
          ),
        ),
        Load<JsonMap>(
          () => c.api.inbox('list'),
          (v, _) => tile(
            t('Notifications', 'सूचनाएँ'),
            detail: '${v['unread']} ${t("unread", "अपठित")}',
            icon: Icons.notifications_none,
            tap: () => open(const Inbox()),
          ),
        ),
        if (g >= 7)
          tile(
            t('Your performance', 'आपका प्रदर्शन'),
            icon: Icons.insights,
            tap: () => open(const Insights()),
          ),
        tile(
          t('Bookmarks', 'बुकमार्क'),
          icon: Icons.bookmark_border,
          tap: () => open(const Library(4)),
        ),
        tile(
          t('Recent activity', 'हाल की गतिविधि'),
          icon: Icons.history,
          tap: () => open(const Library(5)),
        ),
      ]),
      const Library(0),
      const Exams(),
      stack([
        for (final e in <(String, IconData, Widget)>[
          (t('Performance', 'प्रदर्शन'), Icons.insights, const Insights()),
          (
            t('Progress reports', 'प्रगति रिपोर्ट'),
            Icons.description_outlined,
            const Reports(),
          ),
          (
            t('Learning goals & reminders', 'लक्ष्य और अनुस्मारक'),
            Icons.flag_outlined,
            const Preferences(),
          ),
          (
            t('Notifications', 'सूचनाएँ'),
            Icons.notifications_none,
            const Inbox(),
          ),
          (
            t('Rewards & leaderboard', 'पुरस्कार और रैंक'),
            Icons.emoji_events_outlined,
            const Rewards(),
          ),
          (
            t('Membership', 'सदस्यता'),
            Icons.card_membership,
            const Membership(),
          ),
          (
            t('Account & privacy', 'खाता और गोपनीयता'),
            Icons.shield_outlined,
            const Privacy(),
          ),
        ])
          tile(e.$1, icon: e.$2, tap: () => open(e.$3)),
        tile(
          t('AI Tutor', 'एआई शिक्षक'),
          detail: t(
            'Unavailable • provider disabled',
            'अनुपलब्ध • सेवा बंद है',
          ),
          icon: Icons.lock_outline,
        ),
      ]),
    ];
    return page(
      c,
      'GyaniChacha',
      KeyedSubtree(key: ValueKey((tab, epoch)), child: views[tab]),
      bottom: NavigationBar(
        selectedIndex: tab,
        onDestinationSelected: (i) => setState(() {
          tab = i;
          epoch++;
        }),
        destinations: [
          for (int i = 0; i < 4; i++)
            NavigationDestination(icon: Icon(icons[i]), label: tabs[i]),
        ],
      ),
    );
  }
}

class Library extends StatelessWidget {
  final int depth;
  final JsonMap parent;
  const Library(this.depth, [this.parent = const {}, Key? key])
    : super(key: key);
  @override
  Widget build(BuildContext c) {
    final names = [
      c.t('Subjects', 'विषय'),
      c.t('Chapters', 'अध्याय'),
      c.t('Topics', 'विषयवस्तु'),
      c.t('Lessons & notes', 'पाठ और नोट्स'),
      c.t('Bookmarks', 'बुकमार्क'),
      c.t('Recent activity', 'हाल की गतिविधि'),
    ];
    final content = Load<JsonMap>(
      () => c.api.call(
        [
          'getMyLearningSubjects',
          'getSubjectChapters',
          'getChapterTopics',
          'getTopicResources',
          'listMyBookmarks',
          'getLearningActivity',
        ][depth],
        {
          if (depth == 1) ...{
            'curriculumId': parent['curriculumId'],
            'subjectId': parent['subjectId'],
          },
          if (depth == 2) 'chapterId': parent['chapterId'],
          if (depth == 3) 'topicId': parent['topicId'],
        },
      ),
      (data, reload) {
        final items = rows(
          data[[
            'subjects',
            'chapters',
            'topics',
            'resources',
            'bookmarks',
            'items',
          ][depth]],
        );
        return stack([
          if (depth == 0) title(names.first),
          if (items.isEmpty) empty(c),
          for (final r in items)
            tile(
              c.label(r, depth == 0 ? 'name' : 'title'),
              detail: r['locked'] == true
                  ? c.t('Locked • view requirements', 'लॉक • शर्तें देखें')
                  : [
                      r['type'],
                      r['state'] ?? r['progressState'],
                      if (r['progressPercent'] != null)
                        '${r['progressPercent']}%',
                    ].whereType<String>().join(' · '),
              icon: r['locked'] == true
                  ? Icons.lock_outline
                  : depth < 3
                  ? Icons.folder_open
                  : Icons.article_outlined,
              tap: r['available'] == false
                  ? null
                  : () async {
                      await c.go(
                        r['locked'] == true
                            ? const Membership()
                            : depth < 3
                            ? Library(depth + 1, r)
                            : Reader(r['contentId']),
                      );
                      reload();
                    },
            ),
          if (data['truncated'] == true)
            Text(c.t('Showing a limited selection', 'सीमित सूची दिखाई गई है')),
        ]);
      },
    );
    return depth == 0 ? content : page(c, names[depth], content);
  }
}

class Reader extends StatefulWidget {
  final String id;
  const Reader(this.id, {super.key});
  @override
  State<Reader> createState() => _ReaderState();
}

class _ReaderState extends State<Reader> {
  Timer? timer;
  bool sending = false;
  int generation = 0;
  bool revoked = false;
  @override
  void dispose() {
    timer?.cancel();
    super.dispose();
  }

  Future<Lesson> fetch() async {
    final request = ++generation;
    timer?.cancel();
    final api = context.api, id = widget.id;
    final lesson = await api.lesson(id);
    if (!mounted || request != generation) return lesson;
    await api.call('updateLearningProgress', {
      'contentId': id,
      'action': 'opened',
    });
    if (!mounted || request != generation) return lesson;
    final session = uuid();
    int sequence = 0;
    Future<void> pulse() async {
      if (!mounted ||
          sending ||
          ModalRoute.of(context)?.isCurrent != true ||
          WidgetsBinding.instance.lifecycleState != AppLifecycleState.resumed) {
        return;
      }
      sending = true;
      try {
        if (sequence > 0 &&
            (await api.lesson(id)).revision != lesson.revision) {
          throw const Failure(403);
        }
        if (!mounted || generation != request) return;
        await api.call('recordStudySession', {
          'seconds': sequence == 0 ? 1 : 30,
          'pulse': {'session': session, 'sequence': sequence, 'contentId': id},
        });
        sequence++;
      } catch (_) {
        if (generation != request) return;
        timer?.cancel();
        if (mounted) setState(() => revoked = true);
      } finally {
        sending = false;
      }
    }

    timer = Timer.periodic(const Duration(seconds: 30), (_) => pulse());
    unawaited(pulse());
    return lesson;
  }

  @override
  Widget build(BuildContext c) => page(
    c,
    c.t('Study', 'अध्ययन'),
    revoked
        ? OutlinedButton(
            onPressed: () => setState(() => revoked = false),
            child: Text(
              c.t('Session paused. Recheck access', 'सत्र रुका। पुनः जाँचें'),
            ),
          )
        : Load<Lesson>(fetch, (lesson, reload) {
            final d = lesson.data, video = row(d['video'])['externalVideoId'];
            final complete = row(d['progress'])['state'] == 'completed';
            return stack([
              title(c.label(d)),
              if (c.label(d, 'description') != '—')
                Text(c.label(d, 'description')),
              for (final block in lesson.blocks) ...[
                if (block['text'] != null)
                  SelectableText(
                    block['text'],
                    style: TextStyle(
                      fontSize: block['type'] == 'heading' ? 22 : 18,
                      height: 1.55,
                      fontWeight: block['type'] == 'heading'
                          ? FontWeight.bold
                          : null,
                    ),
                  ),
                for (final item in block['items'] ?? []) Text('• $item'),
                for (final cells in block['rows'] ?? [])
                  Text((cells as List).join('   |   ')),
              ],
              if (video is String && RegExp(r'^[\w-]{11}$').hasMatch(video))
                ActionButton(
                  c.t('Play on YouTube', 'YouTube पर देखें'),
                  () async {
                    if (await confirm(
                          c,
                          c.t(
                            'Open this public video on YouTube?',
                            'सार्वजनिक वीडियो YouTube पर खोलें?',
                          ),
                        ) &&
                        c.mounted) {
                      if ((await c.api.lesson(lesson.id)).revision !=
                          lesson.revision) {
                        throw const Failure(403);
                      }
                      await launchUrl(
                        Uri.https('www.youtube.com', '/watch', {'v': video}),
                        mode: LaunchMode.externalApplication,
                      );
                    }
                  },
                ),
              if (row(d['resource'])['requiresStorage'] == true)
                Text(c.t('Private files unavailable', 'निजी फाइल उपलब्ध नहीं')),
              if (complete)
                Text(c.t('Completed', 'पूरा हुआ'))
              else
                ActionButton(c.t('Mark complete', 'पूरा करें'), () async {
                  final api = c.api;
                  if ((await api.lesson(lesson.id)).revision !=
                      lesson.revision) {
                    reload();
                    return;
                  }
                  await api.call('updateLearningProgress', {
                    'contentId': lesson.id,
                    'action': 'completed',
                  });
                  reload();
                }),
              ActionButton(
                lesson.bookmarked
                    ? c.t('Remove bookmark', 'बुकमार्क हटाएँ')
                    : c.t('Bookmark', 'बुकमार्क करें'),
                () async {
                  await c.api.call(
                    lesson.bookmarked ? 'removeBookmark' : 'createBookmark',
                    {'contentId': lesson.id},
                  );
                  reload();
                },
              ),
              OutlinedButton(
                onPressed: () => c.go(Issue(lesson)),
                child: Text(c.t('Report an issue', 'समस्या रिपोर्ट करें')),
              ),
            ]);
          }),
  );
}

class Issue extends StatefulWidget {
  final Lesson lesson;
  const Issue(this.lesson, {super.key});
  @override
  State<Issue> createState() => _IssueState();
}

class _IssueState extends State<Issue> {
  String category = 'incorrect', description = '';
  @override
  Widget build(BuildContext c) => page(
    c,
    c.t('Report issue', 'समस्या की सूचना'),
    stack([
      dropdown(c.t('Reason', 'कारण'), category, {
        'incorrect': c.t('Incorrect', 'गलत'),
        'incomplete': c.t('Incomplete', 'अधूरा'),
        'broken': c.t('Broken', 'लिंक खराब'),
        'inappropriate': c.t('Inappropriate', 'अनुचित'),
        'copyright': c.t('Copyright', 'कॉपीराइट'),
        'other': c.t('Other', 'अन्य'),
      }, (v) => setState(() => category = v)),
      TextField(
        maxLength: 600,
        onChanged: (s) => description = s,
        decoration: InputDecoration(
          labelText: c.t(
            'Details • no personal data',
            'विवरण • निजी जानकारी न दें',
          ),
        ),
      ),
      ActionButton(c.t('Send', 'भेजें'), () async {
        await c.api.call('reportContent', {
          'kind': 'resource',
          'contentId': widget.lesson.id,
          'revisionId': widget.lesson.revision,
          'category': category,
          'description': description,
        });
        if (c.mounted) Navigator.pop(c);
      }),
    ]),
  );
}
