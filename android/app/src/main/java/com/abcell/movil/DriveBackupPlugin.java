package com.abcell.movil;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.util.Log;

import androidx.activity.result.ActivityResult;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.android.gms.auth.api.signin.GoogleSignIn;
import com.google.android.gms.auth.api.signin.GoogleSignInAccount;
import com.google.android.gms.auth.api.signin.GoogleSignInClient;
import com.google.android.gms.auth.api.signin.GoogleSignInOptions;
import com.google.android.gms.common.api.Scope;
import com.google.android.gms.tasks.Task;
import com.google.api.client.googleapis.extensions.android.gms.auth.GoogleAccountCredential;
import com.google.api.client.http.FileContent;
import com.google.api.client.http.HttpRequest;
import com.google.api.client.http.HttpRequestInitializer;
import com.google.api.client.json.gson.GsonFactory;
import com.google.api.services.drive.Drive;
import com.google.api.services.drive.DriveScopes;
import com.google.api.services.drive.model.File;
import com.google.api.services.drive.model.FileList;

import java.io.ByteArrayOutputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.util.Collections;
import java.util.List;

@CapacitorPlugin(name = "DriveBackup")
public class DriveBackupPlugin extends Plugin {

    private static final String TAG = "DriveBackup";
    private static final String DRIVE_FILE_NAME = "abcell-respaldo.json";
    private static final String DRIVE_PREFS = "abcell_drive";
    private static final int TIMEOUT_MS = 30000;

    private static final HttpRequestInitializer HTTP_TIMEOUT = new HttpRequestInitializer() {
        @Override
        public void initialize(HttpRequest request) throws IOException {
            request.setConnectTimeout(TIMEOUT_MS);
            request.setReadTimeout(TIMEOUT_MS);
        }
    };

    private GoogleSignInClient signInClient;
    private PluginCall pendingConnectCall;
    private PluginCall pendingUploadCall;

    private GoogleSignInClient getClient() {
        if (signInClient != null) return signInClient;
        GoogleSignInOptions options = new GoogleSignInOptions.Builder(GoogleSignInOptions.DEFAULT_SIGN_IN)
            .requestIdToken(BuildConfig.DRIVE_WEB_CLIENT_ID)
            .requestServerAuthCode(BuildConfig.DRIVE_WEB_CLIENT_ID, false)
            .requestEmail()
            .requestScopes(new Scope(DriveScopes.DRIVE_APPDATA))
            .build();
        signInClient = GoogleSignIn.getClient(getContext(), options);
        return signInClient;
    }

    private boolean isConfigured() {
        String id = BuildConfig.DRIVE_WEB_CLIENT_ID;
        return id != null && !id.isEmpty() && !id.startsWith("REPLACE_");
    }

    private GoogleSignInAccount lastAccount() {
        return GoogleSignIn.getLastSignedInAccount(getContext());
    }

    private JSObject statusJson(GoogleSignInAccount account) {
        JSObject o = new JSObject();
        o.put("connected", account != null);
        o.put("email", account != null && account.getEmail() != null ? account.getEmail() : "");
        return o;
    }

    private Drive createDriveServiceSafe(GoogleSignInAccount account) {
        GoogleAccountCredential credential = GoogleAccountCredential.usingOAuth2(
            getContext(), Collections.singletonList(DriveScopes.DRIVE_APPDATA));
        credential.setSelectedAccountName(account.getEmail());
        return new Drive.Builder(
            com.google.api.client.extensions.android.http.AndroidHttp.newCompatibleTransport(),
            new GsonFactory(),
            credential)
            .setHttpRequestInitializer(HTTP_TIMEOUT)
            .setApplicationName("ABCell Movil")
            .build();
    }

    private void notifyState() {
        GoogleSignInAccount account = lastAccount();
        JSObject payload = new JSObject();
        payload.put("connected", account != null);
        payload.put("email", account != null && account.getEmail() != null ? account.getEmail() : "");
        notifyListeners("driveStateChanged", payload);
    }

    @PluginMethod
    public void getStatus(PluginCall call) {
        call.resolve(statusJson(isConfigured() ? lastAccount() : null));
    }

    @PluginMethod
    public void connect(PluginCall call) {
        if (!isConfigured()) {
            call.reject("La clave de Google Drive aún no está configurada en esta versión. Falta el ID de cliente web en la compilación.");
            return;
        }
        pendingConnectCall = call;
        Intent signInIntent = getClient().getSignInIntent();
        startActivityForResult(call, signInIntent, "onConnectResult");
    }

    @ActivityCallback
    private void onConnectResult(PluginCall call, ActivityResult result) {
        if (pendingConnectCall == null) pendingConnectCall = call;
        if (result.getResultCode() != Activity.RESULT_OK) {
            pendingConnectCall.reject("Inicio de sesión cancelado.");
            pendingConnectCall = null;
            return;
        }
        Task<GoogleSignInAccount> task = GoogleSignIn.getSignedInAccountFromIntent(result.getData());
        if (task.isSuccessful() && task.getResult() != null) {
            GoogleSignInAccount account = task.getResult();
            DriveBackupWorker.persistAccountInfo(getContext(), account.getEmail());
            notifyState();
            pendingConnectCall.resolve(statusJson(account));
        } else {
            pendingConnectCall.reject("No se pudo iniciar sesión con Google. Inténtalo de nuevo.");
        }
        pendingConnectCall = null;
    }

    @PluginMethod
    public void disconnect(PluginCall call) {
        try {
            DriveBackupWorker.clearAccount(getContext());
            DriveBackupScheduler.cancel(getContext());
            if (signInClient != null) {
                signInClient.signOut();
                signInClient.revokeAccess();
            }
        } catch (Exception ignored) {
        }
        notifyState();
        JSObject o = new JSObject();
        o.put("ok", true);
        call.resolve(o);
    }

    @PluginMethod
    public void configureSchedule(PluginCall call) {
        String frequency = call.getString("frequency", "off");
        String time = call.getString("time", "02:00");
        DriveBackupScheduler.apply(getContext(), frequency, time);
        JSObject o = new JSObject();
        o.put("ok", true);
        call.resolve(o);
    }

    @PluginMethod
    public void queuePending(PluginCall call) {
        String json = call.getString("json");
        if (json == null || json.isEmpty()) {
            call.reject("Falta el contenido de la copia de seguridad.");
            return;
        }
        DriveBackupWorker.savePendingJson(getContext(), json);
        JSObject o = new JSObject();
        o.put("ok", true);
        call.resolve(o);
    }

    @PluginMethod
    public void getSchedule(PluginCall call) {
        android.content.SharedPreferences prefs = getContext().getSharedPreferences(DRIVE_PREFS, android.content.Context.MODE_PRIVATE);
        JSObject o = new JSObject();
        o.put("frequency", prefs.getString("frequency", "off"));
        o.put("time", prefs.getString("time", "02:00"));
        o.put("lastRun", prefs.getString("lastRun", ""));
        o.put("lastResult", prefs.getString("lastResult", ""));
        call.resolve(o);
    }

    @PluginMethod
    public void uploadNow(PluginCall call) {
        String json = call.getString("json");
        if (json == null || json.isEmpty()) { call.reject("Falta el contenido de la copia de seguridad."); return; }
        if (!isConfigured()) { call.reject("La clave de Google Drive aún no está configurada en esta versión."); return; }
        pendingUploadCall = call;
        GoogleSignInAccount account = lastAccount();
        if (account == null) {
            // Sin sesión: se abre el selector de cuenta y al volver se sube.
            pendingUploadJson = json;
            Intent signInIntent = getClient().getSignInIntent();
            startActivityForResult(call, signInIntent, "onUploadConnectResult");
            return;
        }
        uploadWithAccount(call, account, json);
    }

    @ActivityCallback
    private void onUploadConnectResult(PluginCall call, ActivityResult result) {
        String json = pendingUploadJson;
        pendingUploadJson = null;
        if (result.getResultCode() != Activity.RESULT_OK || json == null) {
            if (pendingUploadCall != null) { pendingUploadCall.reject("Inicio de sesión cancelado. La copia no se hizo."); pendingUploadCall = null; }
            return;
        }
        Task<GoogleSignInAccount> task = GoogleSignIn.getSignedInAccountFromIntent(result.getData());
        if (task.isSuccessful() && task.getResult() != null) {
            GoogleSignInAccount account = task.getResult();
            DriveBackupWorker.persistAccountInfo(getContext(), account.getEmail());
            notifyState();
            uploadWithAccount(call, account, json);
        } else if (pendingUploadCall != null) {
            pendingUploadCall.reject("No se pudo iniciar sesión con Google.");
            pendingUploadCall = null;
        }
    }

    private String pendingUploadJson;

    private void uploadWithAccount(PluginCall call, GoogleSignInAccount account, String json) {
        new Thread(() -> {
            try {
                Drive service = createDriveServiceSafe(account);
                java.io.File tmp = new java.io.File(getContext().getCacheDir(), DRIVE_FILE_NAME);
                try (FileOutputStream fos = new FileOutputStream(tmp)) {
                    fos.write(json.getBytes("UTF-8"));
                }
                File metadata = new File();
                metadata.setName(DRIVE_FILE_NAME);
                metadata.setParents(Collections.singletonList("appDataFolder"));
                FileContent media = new FileContent("application/json", tmp);
                File created = service.files().create(metadata, media)
                    .setFields("id,name,size,modifiedTime")
                    .execute();
                trimBackups(service);
                JSObject res = new JSObject();
                res.put("ok", true);
                res.put("fileId", created.getId() == null ? "" : created.getId());
                res.put("name", created.getName() == null ? DRIVE_FILE_NAME : created.getName());
                res.put("size", created.getSize() == null ? 0L : created.getSize().longValue());
                res.put("modifiedTime", created.getModifiedTime() == null ? "" : created.getModifiedTime().toString());
                android.content.SharedPreferences prefs = getContext().getSharedPreferences(DRIVE_PREFS, android.content.Context.MODE_PRIVATE);
                prefs.edit().putString("lastRun", created.getModifiedTime() == null ? "" : created.getModifiedTime().toString())
                    .putString("lastResult", "Copia manual subida a Google Drive.").apply();
                call.resolve(res);
            } catch (Exception e) {
                Log.e(TAG, "upload failed", e);
                call.reject("No se pudo subir la copia a Google Drive: " + e.getMessage());
            }
        }).start();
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

    @PluginMethod
    public void downloadLatest(PluginCall call) {
        if (!isConfigured()) { call.reject("La clave de Google Drive aún no está configurada en esta versión."); return; }
        GoogleSignInAccount account = lastAccount();
        if (account == null) {
            pendingConnectCall = call;
            Intent signInIntent = getClient().getSignInIntent();
            startActivityForResult(call, signInIntent, "onDownloadConnectResult");
            return;
        }
        downloadWithAccount(call, account);
    }

    @ActivityCallback
    private void onDownloadConnectResult(PluginCall call, ActivityResult result) {
        if (result.getResultCode() != Activity.RESULT_OK) {
            call.reject("Inicio de sesión cancelado.");
            return;
        }
        Task<GoogleSignInAccount> task = GoogleSignIn.getSignedInAccountFromIntent(result.getData());
        if (task.isSuccessful() && task.getResult() != null) {
            GoogleSignInAccount account = task.getResult();
            DriveBackupWorker.persistAccountInfo(getContext(), account.getEmail());
            notifyState();
            downloadWithAccount(call, account);
        } else {
            call.reject("No se pudo iniciar sesión con Google.");
        }
    }

    private void downloadWithAccount(PluginCall call, GoogleSignInAccount account) {
        new Thread(() -> {
            try {
                Drive service = createDriveServiceSafe(account);
                FileList list = service.files().list()
                    .setSpaces("appDataFolder")
                    .setQ("name = '" + DRIVE_FILE_NAME + "' and trashed = false")
                    .setOrderBy("modifiedTime desc")
                    .setFields("files(id,name,size,modifiedTime)")
                    .setPageSize(1)
                    .execute();
                List<File> files = list.getFiles();
                if (files == null || files.isEmpty()) {
                    call.reject("No hay ninguna copia de seguridad en Google Drive para esta cuenta todavía. Primero sube una copia con «Hacer copia ahora».");
                    return;
                }
                File latest = files.get(0);
                InputStream in = service.files().get(latest.getId()).executeMediaAsInputStream();
                ByteArrayOutputStream bos = new ByteArrayOutputStream();
                byte[] buf = new byte[8192];
                int n;
                while ((n = in.read(buf)) > 0) bos.write(buf, 0, n);
                in.close();
                String json = bos.toString("UTF-8");
                JSObject res = new JSObject();
                res.put("email", account.getEmail() == null ? "" : account.getEmail());
                res.put("fileName", latest.getName() == null ? DRIVE_FILE_NAME : latest.getName());
                res.put("modifiedTime", latest.getModifiedTime() == null ? "" : latest.getModifiedTime().toString());
                res.put("json", json);
                call.resolve(res);
            } catch (Exception e) {
                Log.e(TAG, "download failed", e);
                call.reject("No se pudo bajar la copia de Google Drive: " + e.getMessage());
            }
        }).start();
    }
}
