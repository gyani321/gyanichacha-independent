part of '../main.dart';

Future<void> follow(BuildContext c, String? path) async {
  if (path == null || !path.startsWith('/')) return;
  final uri = Uri.tryParse(path);
  if (uri == null ||
      uri.hasAuthority ||
      uri.hasScheme ||
      uri.pathSegments.isEmpty) {
    return;
  }
  final p = uri.pathSegments;
  switch (p.first) {
    case 'learn':
      if (p.length == 2) await c.go(Reader(p.last));
      break;
    case 'performance':
      await c.go(const Insights());
      break;
    case 'dashboard':
      Navigator.of(c).popUntil((route) => route.isFirst);
      break;
    case 'assessments':
      if (uri.fragment == 'assess-badges-title') {
        await c.go(const Rewards());
        break;
      }
      if (p.length == 2) {
        final data = await c.api.call('listAvailableAssessments');
        final match = rows(
          data['items'],
        ).where((e) => e['id'] == p.last).firstOrNull;
        if (!c.mounted) return;
        if (match == null || match['locked'] == true) throw const Failure(403);
        await c.go(Instructions(match));
        break;
      }
      await c.go(const ExamList());
      break;
    case 'reports':
      await c.go(const Reports());
      break;
    case 'goals':
      await c.go(const Preferences());
      break;
    case 'membership':
      await c.go(const Membership());
      break;
    default:
      return;
  }
}

class ExamList extends StatelessWidget {
  const ExamList({super.key});
  @override
  Widget build(BuildContext c) =>
      page(c, c.t('Tests', 'परीक्षा'), const Exams());
}

String percent(dynamic n) => n is num ? '$n%' : '—';

class Insights extends StatefulWidget {
  const Insights({super.key});
  @override
  State<Insights> createState() => _InsightsState();
}

class _InsightsState extends State<Insights> {
  String range = 'week';
  @override
  Widget build(BuildContext c) => page(
    c,
    c.t('Performance', 'प्रदर्शन'),
    stack([
      dropdown(c.t('Period', 'अवधि'), range, {
        'today': c.t('Today', 'आज'),
        'week': c.t('7 days', '7 दिन'),
        'month': c.t('30 days', '30 दिन'),
        'year': c.t('Academic year', 'सत्र'),
      }, (v) => setState(() => range = v)),
      Load<JsonMap>(
        () => c.api.report('view', {
          'locale': c.hi ? 'hi' : 'en',
          'filter': {'period': range},
        }),
        (v, _) => metrics(c, v),
        key: ValueKey((range, c.hi)),
      ),
    ]),
  );
}

Widget metrics(BuildContext c, JsonMap d) {
  final m = row(d['summary']),
      p = row(d['period']),
      context = row(d['context']),
      t = c.t;
  final reasons = {
    'resume': t('Continue an unfinished lesson', 'अधूरा पाठ पूरा करें'),
    'revise': t('Review missed questions', 'गलत उत्तरों की समीक्षा करें'),
    'chapter': t('Complete this chapter', 'अध्याय पूरा करें'),
    'practice': t('Practice available', 'अभ्यास करें'),
    'review': t('Review a completed lesson', 'पूरा पाठ दोहराएँ'),
    'streak': t('Continue studying', 'अध्ययन जारी रखें'),
    'upcoming': t('Prepare for an assessment', 'परीक्षा की तैयारी करें'),
  };
  return stack([
    Text(
      '${context['board']} · ${t("Class", "कक्षा")} ${context['grade']}\n${p['from']} – ${p['to']}',
    ),
    if (d['partial'] == true) Text(t('Limited data', 'सीमित आँकड़े')),
    title(t('Learning summary', 'अध्ययन सारांश')),
    Text(
      '${t("Lessons", "पाठ")} ${m['lessons']}   •   ${t("Chapters", "अध्याय")} ${m['chapters']}',
    ),
    Text(
      '${t("Active days", "सक्रिय दिन")} ${m['days']}   •   ${m['seconds'] ?? "—"} ${t("seconds", "सेकंड")}',
    ),
    Text(
      '${t("Graded", "जाँचे गए")} ${m['graded']}   •   ${t("Average", "औसत")} ${percent(m["average"])}',
    ),
    Text(
      '${t("Coverage", "प्रगति")} ${d["coverage"]} / ${d["total"]}   •   ${d["xp"]} XP',
    ),
    title(t('By subject', 'विषय अनुसार')),
    if (rows(d['performance']).isEmpty) empty(c),
    for (final r in rows(d['performance']))
      tile(
        r['name'],
        detail:
            '${r['done']}/${r['total']} • ${percent(r["average"])} (n=${r["n"]})',
      ),
    title(t('Activity & scores', 'गतिविधि और अंक')),
    for (final r in rows(m['daily']))
      Text(
        '${r["date"]} • ${r["seconds"]} s • ${percent(r["average"])} (n=${r["n"]})',
      ),
    title(t('Suggested next steps', 'अगले कदम')),
    if (rows(d['suggestions']).isEmpty) empty(c),
    for (final r in rows(d['suggestions']))
      tile(
        r['title'],
        detail:
            '${reasons[r["reason"]] ?? human(r["reason"])}${r["reason"] == "revise" ? " · ${r["missed"]}/${r["sample"]}" : ""}',
        tap: r['href'] == null ? null : () => follow(c, r['href']),
      ),
    Text(
      t(
        'Based on available records only. Small samples may be incomplete.',
        'केवल उपलब्ध रिकॉर्ड पर आधारित। छोटे नमूने अधूरे हो सकते हैं।',
      ),
    ),
  ]);
}

class Reports extends StatefulWidget {
  const Reports({super.key});
  @override
  State<Reports> createState() => _ReportsState();
}

class _ReportsState extends State<Reports> {
  int index = 0;
  final requests = <String, String>{};
  @override
  Widget build(BuildContext c) => page(
    c,
    c.t('Reports', 'रिपोर्ट'),
    Load<JsonMap>(() => c.api.report('history', {'page': index}), (v, refresh) {
      final names = {
        'weekly': c.t('Weekly', 'साप्ताहिक'),
        'monthly': c.t('Monthly', 'मासिक'),
        'custom': c.t('Custom', 'चुनी हुई अवधि'),
      };
      return stack([
        for (final kind in ['weekly', 'monthly'])
          if (v['available'] == true && v[kind] == true)
            ActionButton(
              '${c.t("Generate", "बनाएँ")} • ${names[kind]}',
              () async {
                final result = await c.api.report('generate', {
                  'kind': kind,
                  'filter': {'period': 'week'},
                  'locale': c.hi ? 'hi' : 'en',
                  'requestId': requests.putIfAbsent(kind, uuid),
                });
                requests.remove(kind);
                if (c.mounted) {
                  refresh();
                  await c.go(Sheet(result['report']));
                }
              },
            ),
        Text(
          c.t(
            'External sharing disabled. Only a verified guardian can use authorized access.',
            'बाहरी साझाकरण बंद है। केवल सत्यापित अभिभावक अधिकृत पहुँच पा सकते हैं।',
          ),
        ),
        if (rows(v['items']).isEmpty) empty(c),
        for (final h in rows(v['items'])) ...[
          tile(
            names[h['kind']] ?? '—',
            detail: '${h["period"]["from"]} – ${h["period"]["to"]}',
            tap: () => c.go(Sheet(h['id'])),
          ),
          if (h['shared'] == true)
            ActionButton(c.t('Revoke access', 'पहुँच हटाएँ'), () async {
              await c.api.report('revoke', {'report': h['id']});
              refresh();
            }),
        ],
        pager(
          c,
          index,
          v['more'] == true,
          (i) => setState(() => index = i),
          19,
        ),
      ]);
    }, key: ValueKey(index)),
  );
}

Widget pager(
  BuildContext c,
  int page,
  bool more,
  ValueChanged<int> select,
  int max,
) => Wrap(
  alignment: WrapAlignment.spaceBetween,
  children: [
    if (page > 0)
      TextButton(
        onPressed: () => select(page - 1),
        child: Text(c.t('Previous', 'पिछला')),
      ),
    if (more && page < max)
      TextButton(
        onPressed: () => select(page + 1),
        child: Text(c.t('Next', 'अगला')),
      ),
  ],
);

class Sheet extends StatefulWidget {
  final String id;
  const Sheet(this.id, {super.key});
  @override
  State<Sheet> createState() => _SheetState();
}

class _SheetState extends State<Sheet> {
  final boundary = GlobalKey();
  Future<JsonMap> read() => context.api.report('read', {'report': widget.id});
  Future<void> export() async {
    if (!await confirm(
          context,
          context.t('Save a private image PDF?', 'निजी चित्र PDF सहेजें?'),
        ) ||
        !mounted) {
      return;
    }
    await read();
    if (!mounted) return;
    await WidgetsBinding.instance.endOfFrame;
    if (!mounted) return;
    final box =
        boundary.currentContext!.findRenderObject() as RenderRepaintBoundary;
    final ratio = 800 / box.size.width;
    if (box.size.height * ratio > 24000) throw const Failure(413);
    final doc = pdf.Document();
    for (double y = 0; y < box.size.height; y += 1050 / ratio) {
      final shot = await (box as _Paper).capture(
        Rect.fromLTWH(
          0,
          y,
          box.size.width,
          (box.size.height - y).clamp(0.0, 1050 / ratio),
        ),
        pixelRatio: ratio,
      );
      final bytes = await shot.toByteData(format: ui.ImageByteFormat.png);
      shot.dispose();
      final image = pdf.MemoryImage(bytes!.buffer.asUint8List());
      doc.addPage(
        pdf.Page(
          build: (_) => pdf.Align(
            alignment: pdf.Alignment.topCenter,
            child: pdf.Image(image),
          ),
        ),
      );
    }
    final data = await doc.save();
    if (mounted) await savePrivate('progress.pdf', data);
  }

  @override
  Widget build(BuildContext c) => page(
    c,
    c.t('Report', 'रिपोर्ट'),
    Load<JsonMap>(
      read,
      (v, _) => stack([
        ActionButton(c.t('Save PDF', 'PDF सहेजें'), export),
        _PaperWidget(
          key: boundary,
          child: Container(
            color: ivory,
            padding: const EdgeInsets.all(12),
            child: stack([
              title('GyaniChacha'),
              Text(
                '${v["kind"] == "weekly"
                    ? c.t("Weekly", "साप्ताहिक")
                    : v["kind"] == "monthly"
                    ? c.t("Monthly", "मासिक")
                    : c.t("Custom", "चुनी अवधि")} • ${date(v["created"])}',
              ),
              metrics(c, row(v['summary'])),
            ]),
          ),
        ),
      ]),
    ),
  );
}

Map<String, String> categories(BuildContext c) => {
  'materials': c.t('Resources', 'सामग्री'),
  'assessments': c.t('Assessments', 'परीक्षा'),
  'reports': c.t('Reports', 'रिपोर्ट'),
  'reminders': c.t('Reminders', 'अनुस्मारक'),
  'rewards': c.t('Rewards', 'पुरस्कार'),
  'membership': c.t('Membership', 'सदस्यता'),
  'announcements': c.t('Announcements', 'घोषणाएँ'),
};

class Preferences extends StatelessWidget {
  const Preferences({super.key});
  @override
  Widget build(BuildContext c) => page(
    c,
    c.t('Goals & notifications', 'लक्ष्य और सूचना'),
    Load<JsonMap>(
      () => c.api.report('preferences'),
      (v, _) => Prefs(row(v['prefs'])),
    ),
  );
}

class Prefs extends StatefulWidget {
  final JsonMap data;
  const Prefs(this.data, {super.key});
  @override
  State<Prefs> createState() => _PrefsState();
}

class _PrefsState extends State<Prefs> {
  late final p = {...widget.data};
  late final enabled = List<String>.from(p['categories']);
  @override
  Widget build(BuildContext c) {
    final t = c.t;
    return stack([
      for (final e in {
        'minutes': t('Daily minutes (0–180)', 'रोज़ मिनट (0–180)'),
        'lessons': t('Weekly lessons (0–50)', 'साप्ताहिक पाठ (0–50)'),
        'practice': t('Weekly practices (0–50)', 'साप्ताहिक अभ्यास (0–50)'),
        'zone': t('Time zone', 'समय क्षेत्र'),
        'at': t('Reminder HH:mm', 'समय HH:mm'),
        'quietStart': t('Quiet from HH:mm', 'शांत अवधि आरंभ HH:mm'),
        'quietEnd': t('Quiet until HH:mm', 'शांत अवधि अंत HH:mm'),
      }.entries)
        TextFormField(
          initialValue: '${p[e.key]}',
          decoration: InputDecoration(labelText: e.value),
          onChanged: (v) =>
              p[e.key] = ['minutes', 'lessons', 'practice'].contains(e.key)
              ? int.tryParse(v)
              : v,
        ),
      dropdown<String>(t('Frequency', 'आवृत्ति'), p['reminders'], {
        'off': t('Off', 'बंद'),
        'weekly': t('Weekly', 'साप्ताहिक'),
        'daily': t('Daily', 'रोज़'),
      }, (v) => setState(() => p['reminders'] = v)),
      for (final e in {
        'assessment': t('Assessment reminders', 'परीक्षा अनुस्मारक'),
        'weekly': t('Weekly reports', 'साप्ताहिक रिपोर्ट'),
        'monthly': t('Monthly reports', 'मासिक रिपोर्ट'),
      }.entries)
        SwitchListTile(
          title: Text(e.value),
          value: p[e.key],
          onChanged: (v) => setState(() => p[e.key] = v),
        ),
      title(t('Notification categories', 'सूचना श्रेणियाँ')),
      for (final e in categories(c).entries)
        CheckboxListTile(
          title: Text(e.value),
          value: enabled.contains(e.key),
          onChanged: (v) => setState(() {
            if (v == true) {
              enabled.add(e.key);
            } else {
              enabled.remove(e.key);
            }
          }),
        ),
      ActionButton(t('Save', 'सहेजें'), () async {
        await c.api.report('preferences', {
          'save': {...p, 'locale': c.hi ? 'hi' : 'en', 'categories': enabled},
        });
        if (c.mounted) Navigator.pop(c);
      }),
    ]);
  }
}

class Inbox extends StatefulWidget {
  const Inbox({super.key});
  @override
  State<Inbox> createState() => _InboxState();
}

class _InboxState extends State<Inbox> {
  int index = 0;
  String filter = '';
  @override
  Widget build(BuildContext c) {
    final labels = categories(c), t = c.t;
    return page(
      c,
      t('Notifications', 'सूचनाएँ'),
      stack([
        dropdown(
          t('Category', 'श्रेणी'),
          filter,
          {'': t('All', 'सभी'), ...labels},
          (v) => setState(() {
            filter = v;
            index = 0;
          }),
        ),
        TextButton(
          onPressed: () => c.go(const Preferences()),
          child: Text(t('Preferences', 'सेटिंग')),
        ),
        Load<JsonMap>(
          () => c.api.inbox('list', {
            'page': index,
            if (filter != '') 'category': filter,
          }),
          (d, reload) {
            Future<void> update(String op, [JsonMap? item]) async {
              final r = await c.api.inbox(op, {
                if (item != null) 'key': item['key'],
              });
              if (op == 'open' && c.mounted) await follow(c, r['href']);
              reload();
            }

            return stack([
              ActionButton(
                '${t("Mark all read", "सभी पढ़ी मानें")} • ${d["unread"]}',
                () => update('all'),
              ),
              if (rows(d['items']).isEmpty) empty(c),
              for (final r in rows(d['items'])) ...[
                tile(
                  '${labels[r["category"]]} · ${eventTitle(c, r["type"])}',
                  detail: r['title'],
                  icon: r['read'] == true
                      ? Icons.drafts
                      : Icons.mark_email_unread,
                ),
                Wrap(
                  spacing: 6,
                  runSpacing: 4,
                  children: [
                    ActionButton(t('Open', 'खोलें'), () => update('open', r)),
                    ActionButton(
                      r['read'] == true
                          ? t('Unread', 'अपठित')
                          : t('Read', 'पढ़ा'),
                      () => update(r['read'] == true ? 'unread' : 'read', r),
                    ),
                    ActionButton(
                      t('Dismiss', 'हटाएँ'),
                      () => update('dismiss', r),
                    ),
                  ],
                ),
              ],
              pager(
                c,
                index,
                d['more'] == true,
                (i) => setState(() => index = i),
                15,
              ),
            ]);
          },
          key: ValueKey((filter, index)),
        ),
      ]),
    );
  }
}

class _PaperWidget extends RepaintBoundary {
  const _PaperWidget({super.key, required super.child});
  @override
  RenderRepaintBoundary createRenderObject(BuildContext context) => _Paper();
}

class _Paper extends RenderRepaintBoundary {
  Future<ui.Image> capture(Rect rect, {required double pixelRatio}) =>
      (layer! as OffsetLayer).toImage(rect, pixelRatio: pixelRatio);
}

String eventTitle(BuildContext c, String type) {
  if (!c.hi) return human(type);
  return const {
        'material': 'नई सामग्री',
        'available': 'उपलब्ध',
        'submitted': 'जमा हुआ',
        'pending': 'समीक्षा लंबित',
        'result': 'परिणाम',
        'achievement': 'उपलब्धि',
        'weekly': 'साप्ताहिक',
        'monthly': 'मासिक',
        'custom': 'चुनी अवधि',
        'active': 'सक्रिय',
        'expired': 'समाप्त',
        'cancelled': 'रद्द',
        'study': 'अध्ययन',
        'assessment': 'मूल्यांकन',
        'announcement': 'घोषणा',
      }[type] ??
      'नई सूचना';
}
