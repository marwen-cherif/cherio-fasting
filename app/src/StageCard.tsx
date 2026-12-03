import { nextStage, stageAt } from './engine/stages';
import { hm, stageAfter, t } from './i18n';
import { Card, Link, Text } from './ui';

/** The Stage reached by a Fast in progress, the next one and the time left to reach it. */
export function StageCard({ elapsedMs }: { elapsedMs: number }) {
  const [stage, next] = [stageAt(elapsedMs), nextStage(elapsedMs)];
  return (
    <Card>
      <Text variant="label">{stage ? t('stage.reached', { after: stageAfter(stage) }) : t('stage.none')}</Text>
      {stage && <Text variant="strong">{t(`stage.${stage.key}`)}</Text>}
      {next && <Text variant="small">{t('stage.next', { name: t(`stage.${next.stage.key}`), duration: hm(next.inMs) })}</Text>}
      <Link href="/stages">{t('stage.seeAll')}</Link>
    </Card>
  );
}
