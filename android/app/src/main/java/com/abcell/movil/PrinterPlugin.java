package com.abcell.movil;

import android.Manifest;
import android.annotation.SuppressLint;
import android.bluetooth.BluetoothAdapter;
import android.bluetooth.BluetoothDevice;
import android.bluetooth.BluetoothSocket;
import android.content.Context;
import android.content.pm.PackageManager;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.util.Base64;

import androidx.core.app.ActivityCompat;
import androidx.core.content.ContextCompat;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;

import org.json.JSONObject;

import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.OutputStream;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

@CapacitorPlugin(name = "Printer", permissions = {
    @Permission(alias = "scan", strings = { Manifest.permission.BLUETOOTH_SCAN }),
    @Permission(alias = "connect", strings = { Manifest.permission.BLUETOOTH_CONNECT }),
    @Permission(alias = "location", strings = { Manifest.permission.ACCESS_FINE_LOCATION })
})
public class PrinterPlugin extends Plugin {

    private static final int MAX_SEARCH_SECONDS = 12;
    private static final int CONNECT_TIMEOUT_SECONDS = 20;
    private static final UUID SPP_UUID = UUID.fromString("00001101-0000-1000-8000-00805F9B34FB");
    private static final int PERMISSION_REQUEST = 4101;

    private BluetoothAdapter adapter;
    private BluetoothSocket socket;
    private OutputStream out;
    private String connectedAddress;
    private String connectedName;
    private int connectedWidth = 80;
    // Última búsqueda en curso, para poder responder cuando llega el broadcast.
    private PluginCall pendingScan;
    private final Handler mainHandler = new Handler(Looper.getMainLooper());

    private final android.content.BroadcastReceiver discoveryReceiver = new android.content.BroadcastReceiver() {
        @Override
        public void onReceive(Context context, android.content.Intent intent) {
            if (BluetoothDevice.ACTION_FOUND.equals(intent.getAction())) {
                BluetoothDevice device = intent.getParcelableExtra(BluetoothDevice.EXTRA_DEVICE);
                if (device != null) {
                    rememberDiscovered(device);
                }
                if (pendingScan != null && intent.hasExtra(BluetoothDevice.EXTRA_NAME)) {
                    // No resolvemos en cada hallazgo; seguimos hasta que el escaneo termina.
                }
            } else if (BluetoothAdapter.ACTION_DISCOVERY_FINISHED.equals(intent.getAction())) {
                if (pendingScan != null) {
                    PluginCall call = pendingScan;
                    pendingScan = null;
                    try {
                        JSObject wrapScan = new JSObject();
                        wrapScan.put("devices", scanResult());
                        call.resolve(wrapScan);
                    } catch (Exception ignored) {
                        JSObject wrapScan = new JSObject();
                        try { wrapScan.put("devices", new JSArray()); } catch (Exception ignored2) {}
                        call.resolve(wrapScan);
                    }
                }
            }
        }
    };

    private final List<BluetoothDevice> discovered = new ArrayList<>();

    private synchronized void rememberDiscovered(BluetoothDevice device) {
        for (BluetoothDevice d : discovered) {
            if (d.getAddress().equals(device.getAddress())) return;
        }
        discovered.add(device);
    }

    @Override
    public void load() {
        adapter = BluetoothAdapter.getDefaultAdapter();
        Context ctx = getContext();
        android.content.IntentFilter filter = new android.content.IntentFilter();
        filter.addAction(BluetoothDevice.ACTION_FOUND);
        filter.addAction(BluetoothAdapter.ACTION_DISCOVERY_FINISHED);
        if (Build.VERSION.SDK_INT >= 33) {
            ctx.registerReceiver(discoveryReceiver, filter, Context.RECEIVER_EXPORTED);
        } else {
            ctx.registerReceiver(discoveryReceiver, filter);
        }
    }

    private boolean hasPermissions() {
        Context ctx = getContext();
        if (Build.VERSION.SDK_INT >= 31) {
            return ContextCompat.checkSelfPermission(ctx, Manifest.permission.BLUETOOTH_SCAN) == PackageManager.PERMISSION_GRANTED
                && ContextCompat.checkSelfPermission(ctx, Manifest.permission.BLUETOOTH_CONNECT) == PackageManager.PERMISSION_GRANTED;
        }
        return ContextCompat.checkSelfPermission(ctx, Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED;
    }

    private void requestPermissions(PluginCall call, Runnable after) {
        if (hasPermissions()) { after.run(); return; }
        pendingAfterPermission = after;
        pendingPermissionCall = call;
        if (Build.VERSION.SDK_INT >= 31) {
            requestPermissionForAliases(new String[]{"scan", "connect"}, call, "onBluetoothPermissionResult");
        } else {
            requestPermissionForAliases(new String[]{"location"}, call, "onBluetoothPermissionResult");
        }
    }

    private Runnable pendingAfterPermission;
    private PluginCall pendingPermissionCall;

    @PermissionCallback
    private void onBluetoothPermissionResult(PluginCall call) {
        Runnable after = pendingAfterPermission;
        PluginCall original = pendingPermissionCall;
        pendingAfterPermission = null;
        pendingPermissionCall = null;
        if (after != null && hasPermissions()) {
            after.run();
        } else if (original != null) {
            original.reject("Permiso Bluetooth denegado. Actívalo en los ajustes de la app.");
        }
    }

    @SuppressLint("MissingPermission")
    @PluginMethod
    public void scan(PluginCall call) {
        if (adapter == null) { call.reject("Este equipo no tiene Bluetooth."); return; }
        if (!adapter.isEnabled()) { call.reject("Enciende el Bluetooth del teléfono."); return; }
        requestPermissions(call, () -> {
            try {
                discovered.clear();
                pendingScan = call;
                if (adapter.isDiscovering()) adapter.cancelDiscovery();
                boolean ok = adapter.startDiscovery();
                if (!ok) {
                    pendingScan = null;
                    JSObject wrapScan = new JSObject();
                    wrapScan.put("devices", scanResult());
                    call.resolve(wrapScan);
                    return;
                }
                mainHandler.postDelayed(() -> {
                    if (pendingScan == call) {
                        if (adapter.isDiscovering()) adapter.cancelDiscovery();
                        pendingScan = null;
                        try {
                            JSObject wrapScan = new JSObject();
                            wrapScan.put("devices", scanResult());
                            call.resolve(wrapScan);
                        } catch (Exception e) {
                            JSObject wrapScan = new JSObject();
                            try { wrapScan.put("devices", new JSArray()); } catch (Exception ignored) {}
                            call.resolve(wrapScan);
                        }
                    }
                }, MAX_SEARCH_SECONDS * 1000L);
            } catch (SecurityException e) {
                pendingScan = null;
                call.reject("Permiso Bluetooth denegado.");
            } catch (Exception e) {
                pendingScan = null;
                call.reject(e.getMessage());
            }
        });
    }

    @SuppressLint("MissingPermission")
    private JSArray scanResult() throws Exception {
        JSArray arr = new JSArray();
        // Incluye dispositivos ya vinculados y los descubiertos.
        java.util.Set<BluetoothDevice> bonded = adapter.getBondedDevices();
        HashSetWrapper bondedAddrs = new HashSetWrapper();
        if (bonded != null) {
            for (BluetoothDevice d : bonded) {
                bondedAddrs.add(d.getAddress());
                JSObject o = deviceJson(d);
                o.put("conectado", d.getAddress().equals(connectedAddress));
                arr.put(o);
            }
        }
        synchronized (this) {
            for (BluetoothDevice d : discovered) {
                if (bondedAddrs.contains(d.getAddress())) continue;
                JSObject o = deviceJson(d);
                o.put("conectado", d.getAddress().equals(connectedAddress));
                arr.put(o);
            }
        }
        return arr;
    }

    // Pequeña envoltura para no importar HashSet aquí arriba de forma repetida.
    private static class HashSetWrapper {
        private final java.util.HashSet<String> set = new java.util.HashSet<>();
        void add(String s) { set.add(s); }
        boolean contains(String s) { return set.contains(s); }
    }

    @SuppressLint("MissingPermission")
    private JSObject deviceJson(BluetoothDevice device) throws Exception {
        JSObject o = new JSObject();
        o.put("address", device.getAddress());
        String name = device.getName();
        o.put("name", name == null ? "" : name);
        o.put("ancho", connectedWidth);
        o.put("conectado", device.getAddress().equals(connectedAddress));
        return o;
    }

    @SuppressLint("MissingPermission")
    @PluginMethod
    public void connect(PluginCall call) {
        String address = call.getString("address");
        Integer ancho = call.getInt("ancho");
        if (address == null || address.isEmpty()) { call.reject("Falta la dirección de la impresora."); return; }
        if (adapter == null) { call.reject("Este equipo no tiene Bluetooth."); return; }
        requestPermissions(call, () -> new Thread(() -> {
            long deadline = System.currentTimeMillis() + CONNECT_TIMEOUT_SECONDS * 1000L;
            try {
                if (socket != null) closeQuietly();
                BluetoothDevice device = adapter.getRemoteDevice(address);
                socket = device.createRfcommSocketToServiceRecord(SPP_UUID);
                if (adapter.isDiscovering()) adapter.cancelDiscovery();
                socket.connect();
                if (System.currentTimeMillis() > deadline) {
                    closeQuietly();
                    mainHandler.post(() -> call.reject("Se agotó el tiempo de conexión. Acerca la impresora al teléfono e inténtalo de nuevo."));
                    return;
                }
                out = socket.getOutputStream();
                connectedAddress = address;
                connectedWidth = (ancho != null && ancho == 58) ? 58 : 80;
                String name = device.getName();
                connectedName = name == null ? address : name;
                JSObject res = deviceJson(device);
                res.put("ancho", connectedWidth);
                res.put("conectado", true);
                notifyState(true);
                call.resolve(res);
            } catch (Exception e) {
                closeQuietly();
                mainHandler.post(() -> call.reject("No se pudo conectar: " + e.getMessage()));
            }
        }).start());
    }

    @PluginMethod
    public void exitApp(PluginCall call) {
        call.resolve(new JSObject());
        mainHandler.post(() -> {
            try {
                if (getActivity() != null) getActivity().finish();
            } catch (Exception ignored) {
                // Sin actividad disponible no hay nada que cerrar.
            }
        });
    }

    @PluginMethod
    public void disconnect(PluginCall call) {
        closeQuietly();
        notifyState(false);
        JSObject data = new JSObject();
        data.put("ok", true);
        JSObject res = new JSObject();
        res.put("ok", true);
        res.put("message", "Impresora desconectada.");
        res.put("data", data);
        call.resolve(res);
    }

    @PluginMethod
    public void print(PluginCall call) {
        String texto = call.getString("texto", "");
        Integer ancho = call.getInt("ancho");
        String logo = call.getString("logoDataUrl");
        int width = (ancho != null && ancho == 58) ? 58 : connectedWidth;
        runPrint(call, () -> buildTextBytes(texto, width, logo));
    }

    @PluginMethod
    public void printTicket(PluginCall call) {
        JSONObject ticket = call.getObject("ticket");
        Integer ancho = call.getInt("ancho");
        String logo = call.getString("logoDataUrl");
        int width = (ancho != null && ancho == 58) ? 58 : connectedWidth;
        if (ticket == null) { call.reject("Falta el ticket."); return; }
        runPrint(call, () -> buildTicketBytes(ticket, width, logo));
    }

    @PluginMethod
    public void printNote(PluginCall call) {
        String title = call.getString("title", "");
        String body = call.getString("body", "");
        Integer ancho = call.getInt("ancho");
        String logo = call.getString("logoDataUrl");
        int width = (ancho != null && ancho == 58) ? 58 : connectedWidth;
        runPrint(call, () -> buildNoteBytes(title, body, width, logo));
    }

    private interface ByteBuilder { byte[] build() throws Exception; }

    private void runPrint(PluginCall call, ByteBuilder builder) {
        if (out == null || socket == null || !socket.isConnected()) {
            call.reject("Conecta primero una impresora en la sección Impresoras.");
            return;
        }
        final int width = connectedWidth;
        new Thread(() -> {
            try {
                byte[] bytes = builder.build();
                out.write(bytes);
                out.flush();
                JSObject res = new JSObject();
                res.put("ok", true);
                res.put("message", "Impreso por Bluetooth (" + width + " mm).");
                JSObject data = new JSObject();
                data.put("metodo", "bluetooth");
                res.put("data", data);
                call.resolve(res);
            } catch (Exception e) {
                mainHandler.post(() -> call.reject("Error al imprimir: " + e.getMessage()));
            }
        }).start();
    }

    private byte[] buildTextBytes(String texto, int width, String logoDataUrl) throws Exception {
        java.io.ByteArrayOutputStream bos = new java.io.ByteArrayOutputStream();
        writeLogo(bos, logoDataUrl, width);
        bos.write(texto.getBytes("UTF-8"));
        bos.write(new byte[]{0x0A, 0x0A, 0x0A});
        bos.write(0x1D); bos.write(0x56); bos.write(0x00);
        return bos.toByteArray();
    }

    private byte[] buildNoteBytes(String title, String body, int width, String logoDataUrl) throws Exception {
        java.io.ByteArrayOutputStream bos = new java.io.ByteArrayOutputStream();
        writeLogo(bos, logoDataUrl, width);
        bos.write(centered(title, width).getBytes("UTF-8"));
        bos.write(0x0A);
        for (String line : body.split("\n")) {
            bos.write(wrap(line, width).getBytes("UTF-8"));
            bos.write(0x0A);
        }
        bos.write(new byte[]{0x0A, 0x0A, 0x0A});
        bos.write(0x1D); bos.write(0x56); bos.write(0x00);
        return bos.toByteArray();
    }

    private byte[] buildTicketBytes(JSONObject t, int width, String logoDataUrl) throws Exception {
        java.io.ByteArrayOutputStream bos = new java.io.ByteArrayOutputStream();
        writeLogo(bos, logoDataUrl, width);
        String negocio = t.optString("negocio", "");
        if (!negocio.isEmpty()) { bos.write(centered(negocio, width).getBytes("UTF-8")); bos.write(0x0A); }
        String direccion = t.optString("direccion", "");
        if (!direccion.isEmpty()) { bos.write(centered(direccion, width).getBytes("UTF-8")); bos.write(0x0A); }
        String telefono = t.optString("telefono", "");
        if (!telefono.isEmpty()) { bos.write(centered("Tel: " + telefono, width).getBytes("UTF-8")); bos.write(0x0A); }
        bos.write(separator(width).getBytes("UTF-8")); bos.write(0x0A);
        bos.write(("Ticket #" + t.optInt("folio")).getBytes("UTF-8")); bos.write(0x0A);
        bos.write(wrap("Cliente: " + t.optString("cliente") + (t.optString("clienteTel").isEmpty() ? "" : " (" + t.optString("clienteTel") + ")"), width).getBytes("UTF-8")); bos.write(0x0A);
        bos.write(wrap("Equipo: " + t.optString("equipo"), width).getBytes("UTF-8")); bos.write(0x0A);
        String imei = t.optString("imei");
        if (!imei.isEmpty()) { bos.write(("IMEI: " + imei).getBytes("UTF-8")); bos.write(0x0A); }
        bos.write(wrap("Falla: " + t.optString("falla"), width).getBytes("UTF-8")); bos.write(0x0A);
        String servicio = t.optString("servicio");
        if (!servicio.isEmpty()) { bos.write(wrap("Servicio: " + servicio, width).getBytes("UTF-8")); bos.write(0x0A); }
        String estado = t.optString("estadoFisico");
        if (!estado.isEmpty()) { bos.write(wrap("Estado: " + estado, width).getBytes("UTF-8")); bos.write(0x0A); }
        String pin = t.optString("pin");
        if (!pin.isEmpty()) { bos.write(("PIN: " + pin).getBytes("UTF-8")); bos.write(0x0A); }
        String patron = t.optString("patron");
        if (!patron.isEmpty() && !"Sin patrón".equals(patron)) { bos.write(("Patrón: " + patron).getBytes("UTF-8")); bos.write(0x0A); }
        bos.write(separator(width).getBytes("UTF-8")); bos.write(0x0A);
        String sym = t.optString("simbolo", "$");
        bos.write(("Total: " + sym + money(t.optDouble("total", 0))).getBytes("UTF-8")); bos.write(0x0A);
        bos.write(("Anticipo: " + sym + money(t.optDouble("anticipo", 0))).getBytes("UTF-8")); bos.write(0x0A);
        bos.write(("Saldo: " + sym + money(t.optDouble("saldo", 0))).getBytes("UTF-8")); bos.write(0x0A);
        bos.write(("Estatus: " + t.optString("estatus")).getBytes("UTF-8")); bos.write(0x0A);
        String notas = t.optString("notas");
        if (!notas.isEmpty()) { bos.write(wrap("Notas: " + notas, width).getBytes("UTF-8")); bos.write(0x0A); }
        String garantias = t.optString("garantias");
        if (!garantias.isEmpty()) { bos.write(wrap(garantias, width).getBytes("UTF-8")); bos.write(0x0A); }
        String agradecimiento = t.optString("agradecimiento");
        if (!agradecimiento.isEmpty()) { bos.write(centered(agradecimiento, width).getBytes("UTF-8")); bos.write(0x0A); }
        bos.write(new byte[]{0x0A, 0x0A, 0x0A});
        bos.write(0x1D); bos.write(0x56); bos.write(0x00);
        return bos.toByteArray();
    }

    private String money(double v) {
        return String.format(java.util.Locale.US, "%.2f", v);
    }

    private String separator(int width) {
        int n = width == 58 ? 32 : 48;
        StringBuilder sb = new StringBuilder();
        for (int i = 0; i < n; i++) sb.append('-');
        return sb.toString();
    }

    private String centered(String s, int width) {
        int cols = width == 58 ? 32 : 48;
        String t = s == null ? "" : s.trim();
        if (t.length() >= cols) return t.substring(0, cols);
        int left = (cols - t.length()) / 2;
        StringBuilder sb = new StringBuilder();
        for (int i = 0; i < left; i++) sb.append(' ');
        sb.append(t);
        return sb.toString();
    }

    private String wrap(String s, int width) {
        int cols = width == 58 ? 32 : 48;
        if (s == null) return "";
        StringBuilder out = new StringBuilder();
        String[] words = s.split("\\s+");
        int lineLen = 0;
        for (String w : words) {
            if (w.isEmpty()) continue;
            if (lineLen == 0) { out.append(w); lineLen = w.length(); }
            else if (lineLen + 1 + w.length() <= cols) { out.append(' ').append(w); lineLen += 1 + w.length(); }
            else { out.append('\n').append(w); lineLen = w.length(); }
            while (lineLen > cols) {
                // Palabra muy larga: partir.
                int cut = out.length() - lineLen + cols;
                out.insert(cut, '\n');
                lineLen = lineLen - cols;
            }
        }
        return out.toString();
    }

    private void writeLogo(java.io.ByteArrayOutputStream bos, String logoDataUrl, int width) throws Exception {
        if (logoDataUrl == null || logoDataUrl.isEmpty()) return;
        try {
            String b64 = logoDataUrl;
            int comma = b64.indexOf(',');
            if (comma >= 0) b64 = b64.substring(comma + 1);
            byte[] raw = android.util.Base64.decode(b64, android.util.Base64.DEFAULT);
            // Guardar temporal y leer con BitmapFactory para escalar.
            File tmp = new File(getContext().getCacheDir(), "abcell-logo.png");
            try (FileOutputStream fos = new FileOutputStream(tmp)) { fos.write(raw); }
            Bitmap bmp = BitmapFactory.decodeFile(tmp.getAbsolutePath());
            if (bmp == null) return;
            int targetW = width == 58 ? 384 : 576;
            if (bmp.getWidth() > targetW) {
                int targetH = Math.max(1, (int) (targetW * bmp.getHeight() / (double) bmp.getWidth()));
                bmp = Bitmap.createScaledBitmap(bmp, targetW, targetH, true);
            }
            // ESC/POS raster bit image: GS v 0
            int wBytes = (bmp.getWidth() + 7) / 8;
            bos.write(0x1D); bos.write(0x76); bos.write(0x30); bos.write(0x00);
            bos.write(wBytes & 0xFF); bos.write((wBytes >> 8) & 0xFF);
            bos.write(bmp.getHeight() & 0xFF); bos.write((bmp.getHeight() >> 8) & 0xFF);
            for (int y = 0; y < bmp.getHeight(); y++) {
                byte[] row = new byte[wBytes];
                for (int x = 0; x < bmp.getWidth(); x++) {
                    int px = bmp.getPixel(x, y);
                    int gray = (int) (0.299 * android.graphics.Color.red(px) + 0.587 * android.graphics.Color.green(px) + 0.114 * android.graphics.Color.blue(px));
                    if (gray < 160) {
                        row[x / 8] |= (byte) (1 << (7 - (x % 8)));
                    }
                }
                bos.write(row);
            }
            bos.write(0x0A);
        } catch (Exception ignored) {
            // Logo opcional: si falla, el ticket se imprime sin logo.
        }
    }

    private void notifyState(boolean connected) {
        JSObject payload = new JSObject();
        payload.put("connected", connected);
        payload.put("address", connectedAddress == null ? "" : connectedAddress);
        payload.put("name", connectedName == null ? "" : connectedName);
        notifyListeners("printerStateChanged", payload);
    }

    private void closeQuietly() {
        try { if (out != null) out.close(); } catch (Exception ignored) {}
        try { if (socket != null) socket.close(); } catch (Exception ignored) {}
        out = null;
        socket = null;
        connectedAddress = null;
        connectedName = null;
    }

    @Override
    protected void handleOnDestroy() {
        try { getContext().unregisterReceiver(discoveryReceiver); } catch (Exception ignored) {}
        closeQuietly();
        super.handleOnDestroy();
    }
}
