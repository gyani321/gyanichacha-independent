part of '../main.dart';

class Exams extends StatelessWidget {
  const Exams({super.key});
  @override
  Widget build(
    BuildContext c,
  ) => Load<JsonMap>(() => c.api.call('listAvailableAssessments'), (
    data,
    reload,
  ) {
    final items = rows(data['items']);
    return stack([
      title(c.t('Assessments', 'मूल्यांकन')),
      if (items.isEmpty) empty(c),
      for (final a in items)
        tile(
          c.label(a),
          detail:
              '${a["questionCount"]} ${c.t("questions", "प्रश्न")} • ${a["maxMarks"] ?? "—"} ${c.t("marks", "अंक")}',
          icon: a['locked'] == true ? Icons.lock : Icons.assignment_outlined,
          tap: () async {
            await c.go(
              a['locked'] == true ? const Membership() : Instructions(a),
            );
            reload();
          },
        ),
      title(c.t('My attempts', 'मेरे प्रयास')),
      Load<JsonMap>(() => c.api.call('listMyAttempts', {'limit': 50}), (
        history,
        _,
      ) {
        final attempts = rows(history['items']);
        return stack([
          if (attempts.isEmpty) empty(c),
          for (final a in attempts)
            tile(
              '${a["startedAt"] ?? "—"}',
              detail: a['status'] == 'in_progress'
                  ? c.t('Resume', 'जारी रखें')
                  : c.t('View result', 'परिणाम देखें'),
              tap: () async {
                await c.go(
                  a['status'] == 'in_progress'
                      ? AttemptPage(a['attemptId'])
                      : ResultPage(a['attemptId']),
                );
                reload();
              },
            ),
        ]);
      }),
    ]);
  });
}

class Instructions extends StatelessWidget {
  final JsonMap exam;
  const Instructions(this.exam, {super.key});
  @override
  Widget build(BuildContext c) => page(
    c,
    c.t('Instructions', 'निर्देश'),
    stack([
      title(c.label(exam)),
      Text(
        '${exam['questionCount']} ${c.t("questions", "प्रश्न")} • ${exam['timeLimitSec'] ?? "—"} ${c.t("seconds", "सेकंड")}',
      ),
      Text(
        c.t(
          'Save before leaving. The timer continues when the app closes. Only server-saved responses can be restored. If submission is interrupted, check My attempts.',
          'बाहर जाने से पहले सहेजें। ऐप बंद करने पर भी समय चलता है। केवल सर्वर पर सहेजे उत्तर वापस मिलेंगे। बाधा आने पर मेरे प्रयास देखें।',
        ),
      ),
      ActionButton(c.t('Start or resume', 'शुरू या जारी करें'), () async {
        final start = await c.api.call('startAssessment', {
          'assessmentId': exam['id'],
        });
        if (c.mounted) {
          await Navigator.pushReplacement(
            c,
            MaterialPageRoute(builder: (_) => AttemptPage(start['attemptId'])),
          );
        }
      }),
    ]),
  );
}

class AttemptPage extends StatelessWidget {
  final String id;
  const AttemptPage(this.id, {super.key});
  @override
  Widget build(BuildContext c) => page(
    c,
    c.t('Assessment', 'मूल्यांकन'),
    Load<Attempt>(() => c.api.attempt(id), (a, _) => Take(a)),
  );
}

class Take extends StatefulWidget {
  final Attempt attempt;
  const Take(this.attempt, {super.key});
  @override
  State<Take> createState() => _TakeState();
}

class _TakeState extends State<Take> {
  int index = 0;
  bool busy = false;
  String notice = '';
  Timer? timer;
  Attempt get a => widget.attempt;
  int? get left => a.expires == null
      ? null
      : ((a.expires! - DateTime.now().millisecondsSinceEpoch) / 1000)
            .ceil()
            .clamp(0, 9999999);
  @override
  void initState() {
    super.initState();
    if (a.expires != null) {
      timer = Timer.periodic(const Duration(seconds: 1), (_) {
        if (mounted) setState(() {});
      });
    }
  }

  @override
  void dispose() {
    timer?.cancel();
    super.dispose();
  }

  Future<void> save({bool submit = false, int move = 0}) async {
    if (busy) return;
    final c = context;
    setState(() => busy = true);
    try {
      if (submit &&
          !await confirm(c, c.t('Submit this attempt?', 'प्रयास जमा करें?'))) {
        return;
      }
      if (!c.mounted) return;
      await c.api.call(submit ? 'submitAssessment' : 'saveAssessmentAnswers', {
        'attemptId': a.id,
        'answers': a.answers,
        if (!submit) 'markedForReview': a.marked,
      });
      if (!c.mounted) return;
      if (submit) {
        timer?.cancel();
        await Navigator.pushReplacement(
          c,
          MaterialPageRoute(builder: (_) => ResultPage(a.id)),
        );
        return;
      }
      setState(() {
        index += move;
        notice = c.t('Saved', 'सहेजा गया');
      });
    } catch (_) {
      if (c.mounted) {
        setState(
          () => notice = c.t(
            'Not confirmed. Reopen My attempts to check server status.',
            'पुष्टि नहीं हुई। मेरे प्रयास फिर देखें।',
          ),
        );
      }
    } finally {
      if (c.mounted) setState(() => busy = false);
    }
  }

  @override
  Widget build(BuildContext c) {
    if (a.questions.isEmpty) return empty(c);
    final q = a.questions[index],
        id = q['contentId'] as String,
        type = q['questionType'],
        answer = a.answers[id];
    void change(Object? value) => setState(() {
      notice = '';
      if (value == null) {
        a.answers.remove(id);
      } else {
        a.answers[id] = value;
      }
    });
    return stack([
      Text('${index + 1} / ${a.questions.length}'),
      if (left != null)
        Text('${c.t("Time remaining (estimate)", "शेष समय (अनुमान)")} $left s'),
      title(c.label(q, 'statement')),
      AbsorbPointer(
        absorbing: busy || left == 0,
        child: stack([
          if (type == 'single_mcq' || type == 'multiple_mcq')
            for (final option in rows(q['options'])) ...[
              if (type == 'single_mcq')
                ChoiceChip(
                  label: Text(c.label(option, 'label')),
                  selected: answer == option['id'],
                  onSelected: (_) => change(option['id']),
                )
              else
                CheckboxListTile(
                  value: answer is List && answer.contains(option['id']),
                  title: Text(c.label(option, 'label')),
                  onChanged: (v) {
                    final list = List<String>.from(answer ?? []);
                    if (v == true) {
                      list.add(option['id']);
                    } else {
                      list.remove(option['id']);
                    }
                    change(list);
                  },
                ),
            ]
          else if (type == 'true_false')
            for (final flag in [true, false])
              ChoiceChip(
                label: Text(flag ? c.t('True', 'सही') : c.t('False', 'गलत')),
                selected: answer == flag,
                onSelected: (_) => change(flag),
              )
          else
            TextFormField(
              key: ValueKey(id),
              initialValue: answer?.toString(),
              keyboardType: type == 'numerical'
                  ? const TextInputType.numberWithOptions(
                      decimal: true,
                      signed: true,
                    )
                  : TextInputType.multiline,
              maxLines: type == 'long_answer' ? 6 : 2,
              autocorrect: false,
              enableSuggestions: false,
              decoration: InputDecoration(
                labelText: c.t('Your answer', 'आपका उत्तर'),
              ),
              onChanged: (s) =>
                  change(type == 'numerical' ? num.tryParse(s) : s),
            ),
          CheckboxListTile(
            value: a.marked.contains(id),
            title: Text(c.t('Review later', 'बाद में देखें')),
            onChanged: (v) => setState(() {
              if (v == true) {
                a.marked.add(id);
              } else {
                a.marked.remove(id);
              }
            }),
          ),
          Wrap(
            spacing: 6,
            children: [
              if (index > 0)
                OutlinedButton(
                  onPressed: () => save(move: -1),
                  child: Text(c.t('Previous', 'पिछला')),
                ),
              OutlinedButton(
                onPressed: () => save(),
                child: Text(c.t('Save', 'सहेजें')),
              ),
              if (index < a.questions.length - 1)
                OutlinedButton(
                  onPressed: () => save(move: 1),
                  child: Text(c.t('Save & next', 'सहेजें और आगे बढ़ें')),
                ),
            ],
          ),
        ]),
      ),
      if (busy) const LinearProgressIndicator(),
      Text(notice),
      FilledButton(
        onPressed: busy ? null : () => save(submit: true),
        child: Text(c.t('Submit', 'जमा करें')),
      ),
    ]);
  }
}

class ResultPage extends StatelessWidget {
  final String id;
  const ResultPage(this.id, {super.key});
  @override
  Widget build(BuildContext c) => page(
    c,
    c.t('Result', 'परिणाम'),
    Load<JsonMap>(() => c.api.call('getAssessmentResult', {'attemptId': id}), (
      data,
      _,
    ) {
      final grade = row(data['grading']);
      return stack([
        title(
          grade['pendingManual'] == true
              ? c.t('Awaiting teacher review', 'शिक्षक समीक्षा लंबित')
              : grade['percent'] == null
              ? c.t('Score unavailable', 'अंक उपलब्ध नहीं')
              : '${grade['percent']}%',
        ),
        if (grade['scoreAwarded'] != null)
          Text('${grade['scoreAwarded']} / ${grade['maxMarks']}'),
        for (final (i, q) in rows(grade['perQuestion']).indexed)
          tile(
            '${i + 1}. ${q['marksAwarded'] ?? "—"} / ${q["maxMarks"]}',
            detail: c.label(q, 'explanation'),
          ),
      ]);
    }),
  );
}
