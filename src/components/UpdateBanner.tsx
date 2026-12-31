import { useState } from 'react';
import { APP_VERSION, applyUpdate, useUpdateNotice } from '../lib/update';

/** Aviso de versión nueva, arriba del todo. */
export function UpdateBanner() {
  const { show, warning } = useUpdateNotice();
  const [updating, setUpdating] = useState(false);
  if (!show) return null;
  return (
    <div className="update-banner" role="status">
      <p>
        <strong>Hay una versión nueva.</strong> {warning}
      </p>
      <button
        className="mini-btn mini-btn--on"
        disabled={updating}
        onClick={() => {
          setUpdating(true);
          void applyUpdate();
        }}
      >
        {updating ? 'Actualizando…' : 'Actualizar'}
      </button>
    </div>
  );
}

/** Pie de los Ajustes. */
export function VersionInfo() {
  return <p className="version-info">Versión {APP_VERSION}</p>;
}
