package com.abcell.movil;

// Puente entre la web (localStorage) y el worker de copia automática.
// La web guarda el JSON de respaldo pendiente; el worker lo sube a Drive
// a la hora y con la frecuencia elegidas en Configuración.
public final class DriveBackupBridge {

    private DriveBackupBridge() {}

    public static String pendingJson(android.content.Context context) {
        return DriveBackupWorker.pendingJson(context);
    }

    public static void queuePending(android.content.Context context, String json) {
        DriveBackupWorker.savePendingJson(context, json);
    }
}
