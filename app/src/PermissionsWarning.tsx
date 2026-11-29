import { t } from './i18n';
import { usePermissions } from './notifications';
import { Notice } from './ui';

/** Visible warning while notifications or exact alarms are refused, with a button to fix it. */
export function PermissionsWarning() {
  const { permissions, request } = usePermissions();
  if (!permissions || (permissions.notifications && permissions.exactAlarms)) return null;

  return (
    <Notice
      message={
        !permissions.notifications
          ? t('permissions.notificationsOff')
          : t('permissions.exactAlarmsDenied')
      }
      action={t('common.allow')}
      onAction={request}
    />
  );
}
