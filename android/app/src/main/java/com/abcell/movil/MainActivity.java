package com.abcell.movil;

import android.os.Bundle;
import android.view.KeyEvent;
import android.webkit.WebView;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(PrinterPlugin.class);
        registerPlugin(DriveBackupPlugin.class);
        super.onCreate(savedInstanceState);
    }

    // Botón atrás del teléfono:
    // - Si el WebView puede retroceder en su historial, retrocede ahí
    //   (eso dispara popstate en la web: cierra ventana, vuelve a Panel
    //   o avisa antes de salir).
    // - Si no hay historial web, deja que Android cierre la actividad.
    @Override
    public boolean onKeyDown(int keyCode, KeyEvent event) {
        if (keyCode == KeyEvent.KEYCODE_BACK && event.getRepeatCount() == 0) {
            try {
                WebView webView = getBridge() != null ? getBridge().getWebView() : null;
                if (webView != null && webView.canGoBack()) {
                    webView.goBack();
                    return true;
                }
            } catch (Exception ignored) {
                // Si falla, sigue el comportamiento normal de Android.
            }
        }
        return super.onKeyDown(keyCode, event);
    }
}
