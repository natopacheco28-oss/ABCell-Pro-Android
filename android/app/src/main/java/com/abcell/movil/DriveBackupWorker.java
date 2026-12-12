package com.abcell.movil;

import android.content.Context;
import android.content.SharedPreferences;
import android.util.Log;

import com.google.api.client.extensions.android.http.AndroidHttp;
import com.google.api.client.googleapis.extensions.android.gms.auth.GoogleAccountCredential;
import com.google.api.client.http.FileContent;
import com.google.api.client.http.HttpRequest;
import com.google.api.client.http.HttpRequestInitializer;
import com.google.api.client.json.gson.GsonFactory;
import com.google.api.services.drive.Drive;
import com.google.api.services.drive.DriveScopes;
import com.google.api.services.drive.model.File;
import com.google.api.services.drive.model.FileList;

import org.json.JSONObject;

import java.io.FileOutputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.Collections;
import java.util.List;

import androidx.annotation.NonNull;
import androidx.work.Worker;
import androidx.work.WorkerParameters;

public class DriveBackupWorker extends Worker {

    private static final String TAG = "DriveBackupWorker";
    private static final String PREFS = "abcell_drive";
    private static final String KEY_EMAIL = "email";
    private static final String KEY_FREQ = "frequency";
    private static final String KEY_TIME = "time";
    private static final String KEY_LAST_RUN = "lastRun";
    private static final String KEY_LAST_RESULT = "lastResult";
    private static final String KEY_PENDING_JSON = "pendingJson";
    private static final String DRIVE_FILE_NAME = "abcell-respaldo.json";

    private static final HttpRequestInitializer HTTP_TIMEOUT = new HttpRequestInitializer() {
        @Override
        public void initialize(HttpRequest request) throws IOException {
            request.setConnectTimeout(30000);
            request.setReadTimeout(60000);
        }
    };

    public DriveBackupWorker(@NonNull Context context, @NonNull WorkerParameters params) {
        super(context, params);
    }

    static void persistAccountInfo(Context context, String email) {
        SharedPreferences prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        prefs.edit().putString(KEY_EMAIL, email == null ? "" : email).apply();
    }

    static void clearAccount(Context context) {
        SharedPreferences prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        prefs.edit().remove(KEY_EMAIL).remove(KEY_PENDING_JSON).apply();
    }

    static void savePendingJson(Context context, String json) {
        SharedPreferences prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        prefs.edit().putString(KEY_PENDING_JSON, json).apply();
    }

    static String pendingJson(Context context) {
        SharedPreferences prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        return prefs.getString(KEY_PENDING_JSON, null);
    }

    private static void updateStatus(Context context, String result) {
        SharedPreferences prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        String iso = new java.text.SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss", java.util.Locale.US).format(new java.util.Date());
        prefs.edit().putString(KEY_LAST_RUN, iso).putString(KEY_LAST_RESULT, result).apply();
    }

    @NonNull
    @Override
    public Result doWork() {
        Context context = getApplicationContext();
        SharedPreferences prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        String email = prefs.getString(KEY_EMAIL, "");
        String json = pendingJson(context);
        if (email == null || email.isEmpty()) {
            updateStatus(context, "Sin cuenta de Google vinculada. La copia automática no se hizo.");
            return Result.failure();
        }
        if (json == null || json.isEmpty()) {
            updateStatus(context, "Sin datos nuevos para respaldar. Abre la app y guarda un cambio primero.");
            return Result.failure();
        }
        String clientId = BuildConfig.DRIVE_WEB_CLIENT_ID;
        if (clientId == null || clientId.isEmpty() || clientId.startsWith("REPLACE_")) {
            updateStatus(context, "La clave de Google Drive aún no está configurada en esta versión.");
            return Result.failure();
        }
        try {
            GoogleAccountCredential credential = GoogleAccountCredential.usingOAuth2(
                context, Collections.singletonList(DriveScopes.DRIVE_APPDATA));
            credential.setSelectedAccountName(email);
            Drive service = new Drive.Builder(
                AndroidHttp.newCompatibleTransport(),
                new GsonFactory(),
                credential)
                .setHttpRequestInitializer(HTTP_TIMEOUT)
                .setApplicationName("ABCell Movil")
                .build();

            java.io.File tmp = new java.io.File(context.getCacheDir(), DRIVE_FILE_NAME);
            try (FileOutputStream fos = new FileOutputStream(tmp)) {
                fos.write(json.getBytes(StandardCharsets.UTF_8));
            }
            File metadata = new File();
            metadata.setName(DRIVE_FILE_NAME);
            metadata.setParents(Collections.singletonList("appDataFolder"));
            FileContent media = new FileContent("application/json", tmp);
            File created = service.files().create(metadata, media)
                .setFields("id,name,size,modifiedTime")
                .execute();

            trimBackups(service);

            updateStatus(context, "Copia automática subida a Google Drive (" + (created.getSize() == null ? 0 : created.getSize()) + " bytes).");
            return Result.success();
        } catch (Exception e) {
            Log.e(TAG, "Automatic Drive backup failed", e);
            updateStatus(context, "No se pudo subir la copia automática: " + e.getMessage());
            return Result.retry();
        }
    }

    private void trimBackups(Drive service) {
        try {
            FileList list = service.files().list()
                .setSpaces("appDataFolder")
                .setQ("name = '" + DRIVE_FILE_NAME + "' and trashed = false")
                .setOrderBy("modifiedTime desc")
                .setFields("files(id,name,modifiedTime)")
                .execute();
            List<File> files = list.getFiles();
            if (files != null && files.size() > 3) {
                for (int i = 3; i < files.size(); i++) {
                    service.files().delete(files.get(i).getId()).execute();
                }
            }
        } catch (Exception e) {
            Log.w(TAG, "trim failed", e);
        }
    }

    // Punto de entrada para guardar la copia actual y pedir la subida.
    public static void queueUpload(Context context, String json) {
        savePendingJson(context, json);
        DriveBackupScheduler.enqueueNow(context);
    }

    // Lee el JSON de respaldo que guardó la web (formato de createBackup).
    public static String backupJsonFromState(String stateJson) throws Exception {
        JSONObject root = new JSONObject(stateJson);
        JSONObject wrapper = new JSONObject();
        wrapper.put("app", "ABCell Movil");
        wrapper.put("exportedAt", new java.text.SimpleDateFormat("yyyy-MM-dd HH:mm:ss", java.util.Locale.US).format(new java.util.Date()));
        wrapper.put("data", root);
        return wrapper.toString(2);
    }
}
