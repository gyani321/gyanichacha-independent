part of '../main.dart';

String human(dynamic raw) => '${raw ?? "—"}'.replaceAll(RegExp('[-_]'), ' ');

class Rewards extends StatelessWidget {
  const Rewards({super.key});
  @override
  Widget build(BuildContext c) => page(
    c,
    c.t('Rewards', 'पुरस्कार'),
    Load<JsonMap>(
      () => c.api.call('getGamificationSummary'),
      (d, reload) => stack([
        title('${d['xpTotal']} XP • ${d['levelName']}'),
        Text(
          '${d['coinBalance']} GyaniCoins • ${d['currentStreak']} ${c.t("days", "दिन")}',
        ),
        Text(
          c.t(
            'Educational points only. No cash value or transfers.',
            'केवल शैक्षिक अंक। कोई नकद मूल्य या हस्तांतरण नहीं।',
          ),
        ),
        title(c.t('Achievements', 'उपलब्धियाँ')),
        for (final r in rows(d['badges']))
          tile(
            human(r['id']),
            detail: human(r['criteria']),
            icon: r['earned'] == true ? Icons.emoji_events : Icons.lock_outline,
          ),
        title(c.t('Reward catalogue', 'पुरस्कार सूची')),
        for (final r in rows(d['rewards']))
          if ((d['entitlements'] as List? ?? []).contains(r['id']))
            tile(human(r['id']), detail: c.t('Owned', 'प्राप्त'))
          else
            redeem(c, r['id'], r['coins'], reload),
        title(c.t('Recent transactions', 'हाल के लेनदेन')),
        if (rows(d['recentCoinTransactions']).isEmpty) empty(c),
        for (final r in rows(d['recentCoinTransactions']))
          tile(
            '${r["amount"]} • ${human(r["reason"])}',
            detail: r['createdAt'],
          ),
        title(c.t('Leaderboard', 'रैंकिंग')),
        Load<JsonMap>(
          () => c.api.call('listLeaderboard', {'limit': 20}),
          (v, _) => stack([
            if (rows(v['entries']).isEmpty) empty(c),
            for (final r in rows(v['entries']))
              tile(
                '${r["rank"]}. ${r["displayName"]}',
                detail: '${r["xpTotal"]} XP',
              ),
          ]),
        ),
      ]),
    ),
  );
}

Widget redeem(
  BuildContext c,
  String id,
  int cost,
  VoidCallback reload, {
  int? version,
  String? name,
}) {
  final text = '${name ?? human(id)} • $cost GyaniCoins';
  return ActionButton(text, () async {
    if (!await confirm(c, '${c.t("Redeem", "भुनाएँ")} $text?') || !c.mounted) {
      return;
    }
    await c.api.call('redeemReward', {'rewardId': id, 'version': ?version});
    reload();
  });
}

class Membership extends StatelessWidget {
  const Membership({super.key});
  @override
  Widget build(BuildContext c) => page(
    c,
    c.t('Membership', 'सदस्यता'),
    Load<JsonMap>(
      () => c.api.call('getMembership'),
      (d, reload) => stack([
        title(human(d['status'])),
        Text('${d['balance']} GyaniCoins'),
        if (d['expiresAt'] != null) Text(d['expiresAt']),
        Text(c.t('Payments are disabled.', 'भुगतान बंद हैं।')),
        for (final p in rows(d['plans']))
          tile(
            p['name'],
            detail: [
              c.label(p, 'description'),
              ...p[c.hi ? 'capabilitiesHi' : 'capabilitiesEn'] ?? [],
            ].join('\n'),
          ),
        title(c.t('Access', 'पहुँच')),
        for (final r in rows(d['rows'])) ...[
          tile(
            c.label(r),
            detail: r['locked'] == true
                ? c.t('Locked', 'लॉक')
                : c.t('Available', 'उपलब्ध'),
            icon: r['locked'] == true ? Icons.lock_outline : Icons.check,
          ),
          if (r['locked'] == true && row(r['policy'])['coins'] is int)
            redeem(
              c,
              r['rewardId'],
              r['policy']['coins'],
              reload,
              version: r['version'],
              name: c.label(r),
            ),
          if (row(r['policy'])['badgeId'] != null)
            Text(human(r['policy']['badgeId'])),
        ],
        for (final r in rows(d['grants']))
          tile(
            human(r['rewardId']),
            detail: r['revoked'] == true
                ? c.t('Revoked', 'रद्द')
                : (r['expiresAt'] ?? c.t('No expiry', 'बिना समाप्ति')),
          ),
        title(c.t('Billing history', 'भुगतान इतिहास')),
        Load<JsonMap>(
          () => c.api.call('studentBilling', {'op': 'history'}),
          (h, _) => stack([
            if (rows(h['orders']).isEmpty) empty(c),
            for (final o in rows(h['orders']))
              tile(
                '${o['name']} • ${o['status']}',
                detail:
                    'INR ${(o["amount"] / 100).toStringAsFixed(2)} · ${o["interval"]} · ${date(o["created"])}',
              ),
          ]),
        ),
      ]),
    ),
  );
}

String date(dynamic stamp) => stamp is int
    ? DateTime.fromMillisecondsSinceEpoch(
        stamp,
      ).toLocal().toIso8601String().split('T').first
    : '—';
Widget policy(BuildContext c) => ExpansionTile(
  title: Text(c.t('Privacy & terms', 'गोपनीयता और शर्तें')),
  children: [
    Text(
      c.t(
        'Invited adults only. Use synthetic data, keep credentials private and respect copyright. Firebase and GyaniChacha process account, study records, scores and reports for learning, access and safety. Sign-in is stored on this device. Sign out on shared devices. Reports and notifications follow configured retention. No advertising or live payments. Request access, correction, withdrawal, deletion or grievance review from your account. Contact details await owner approval.',
        'केवल आमंत्रित वयस्क। काल्पनिक डेटा इस्तेमाल करें, पासवर्ड सुरक्षित रखें और कॉपीराइट का सम्मान करें। Firebase और GyaniChacha पढ़ाई और सुरक्षा के लिए खाते, अंक और रिपोर्ट का उपयोग करते हैं। साइन इन डिवाइस पर रहता है। साझा उपकरण पर साइन आउट करें। रिपोर्ट और सूचना तय अवधि तक रहती हैं। विज्ञापन और भुगतान बंद हैं। खाते में जानकारी, सुधार, सहमति वापसी, खाता हटाने या शिकायत का अनुरोध करें। संपर्क विवरण की पुष्टि लंबित है।',
      ),
    ),
  ],
);
const files = MethodChannel('com.gyanichacha.app/files');
Future<void> savePrivate(String name, Uint8List data) =>
    files.invokeMethod<void>('save', {'name': name, 'data': data});

class Privacy extends StatelessWidget {
  const Privacy({super.key});
  @override
  Widget build(BuildContext c) {
    final kinds = {
      'access': c.t('Full access', 'पूर्ण जानकारी'),
      'deletion': c.t('Account deletion', 'खाता हटाना'),
      'correction': c.t('Correction', 'सुधार'),
      'withdrawal': c.t('Consent withdrawal', 'सहमति वापसी'),
      'grievance': c.t('Grievance', 'शिकायत'),
    };
    return page(
      c,
      c.t('Account', 'खाता'),
      stack([
        policy(c),
        ActionButton(
          c.t('Save basic account data', 'मूल खाता जानकारी सहेजें'),
          () async {
            if (!await confirm(
                  c,
                  c.t(
                    'Keep this private copy secure. Continue?',
                    'निजी प्रति सुरक्षित रखें। जारी रखें?',
                  ),
                ) ||
                !c.mounted) {
              return;
            }
            final data = await c.api.privacy('export');
            if (c.mounted) {
              await savePrivate('account.json', utf8.encode(jsonEncode(data)));
            }
          },
        ),
        title(c.t('Request manual review', 'समीक्षा अनुरोध')),
        Text(
          c.t(
            'Withdrawal and deletion are not immediate.',
            'सहमति वापसी और खाता हटाना तत्काल नहीं होता।',
          ),
        ),
        Load<JsonMap>(
          () => c.api.privacy('status'),
          (v, reload) => stack([
            for (final e in kinds.entries)
              if ((v['open'] as List).contains(e.key))
                tile(e.value, detail: c.t('Pending', 'लंबित'))
              else
                ActionButton(e.value, () async {
                  if (!await confirm(c, e.value) || !c.mounted) return;
                  await c.api.privacy('request', {
                    'kind': e.key,
                    'confirm': true,
                  });
                  reload();
                }),
          ]),
        ),
      ]),
    );
  }
}
