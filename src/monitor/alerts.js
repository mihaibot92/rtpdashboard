import { pctChange } from '../lib/utils.js';

export async function evaluateAlerts(ctx, snapshot) {
  const recent = ctx.db.recentSnapshots(snapshot.runtimeKey, 4);
  const alerts = [];

  for (const threshold of [500, 1000]) {
    if (snapshot.value >= threshold) {
      const exists = ctx.db.recentAlertExists(snapshot.runtimeKey, `threshold-${threshold}`, new Date(Date.now() - 6 * 60 * 60 * 1000).toISOString());
      if (!exists) {
        alerts.push({
          sourceKey: snapshot.sourceKey,
          casinoSlug: snapshot.casinoSlug,
          gameSlug: snapshot.gameSlug,
          runtimeKey: snapshot.runtimeKey,
          canonicalGameKey: snapshot.canonicalGameKey,
          type: `threshold-${threshold}`,
          thresholdValue: threshold,
          payload: snapshot,
          sentToTelegram: false
        });
      }
    }
  }

  if (recent.length >= 4) {
    const ordered = [...recent].reverse();
    const changes = [
      pctChange(ordered[0].value, ordered[1].value),
      pctChange(ordered[1].value, ordered[2].value),
      pctChange(ordered[2].value, ordered[3].value)
    ];
    if (changes.every((value) => value != null && value >= 10)) {
      const exists = ctx.db.recentAlertExists(snapshot.runtimeKey, 'three-rises-10pct', new Date(Date.now() - 6 * 60 * 60 * 1000).toISOString());
      if (!exists) {
        alerts.push({
          sourceKey: snapshot.sourceKey,
          casinoSlug: snapshot.casinoSlug,
          gameSlug: snapshot.gameSlug,
          runtimeKey: snapshot.runtimeKey,
          canonicalGameKey: snapshot.canonicalGameKey,
          type: 'three-rises-10pct',
          thresholdValue: null,
          payload: { snapshot, changes },
          sentToTelegram: false
        });
      }
    }
  }

  for (const alert of alerts) {
    let sent = false;
    try {
      const response = await ctx.notifier.send(formatAlert(alert, snapshot));
      sent = Boolean(response?.ok && !response?.skipped);
    } catch (error) {
      sent = false;
    }
    ctx.db.createAlert({ ...alert, sentToTelegram: sent });
  }
}

function formatAlert(alert, snapshot) {
  const prefix = alert.type.startsWith('threshold-') ? 'RTP threshold' : 'RTP momentum';
  return `${prefix}: ${snapshot.casinoName} / ${snapshot.gameName} = ${snapshot.value}% [${alert.type}]`;
}
