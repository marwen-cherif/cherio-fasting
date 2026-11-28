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
          ? 'Les notifications sont désactivées : tu ne seras pas prévenu du début ni de la fin de tes Fasts.'
          : 'Les alarmes exactes sont refusées : tes notifications peuvent arriver en retard.'
      }
      action="Autoriser"
      onAction={request}
    />
  );
}
