package de.soyandsoul.tischdrift;

import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.view.WindowManager;
import androidx.activity.EdgeToEdge;
import androidx.activity.OnBackPressedCallback;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.BridgeActivity;

/**
 * Tischdrift: Vollbild, Bildschirm bleibt an, Zurück-Taste geht erst ans Spiel, Einladungslinks (tischdrift://raum/CODE).
 * Wird beim Build von scripts/patch-android.mjs über die von Capacitor erzeugte Datei kopiert.
 */
public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(TeilenPlugin.class); // beide müssen vor super.onCreate stehen
        registerPlugin(AusrichtungPlugin.class);
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        hideSystemBars();
        // Das Spiel entscheidet: Rennen beenden, Fenster schließen, eine Seite zurück. Nur ganz am Anfang schließt sich die App.
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                getBridge().getWebView().evaluateJavascript("!!(window.zurueckTaste && window.zurueckTaste())", r -> {
                    if (!"true".equals(r)) moveTaskToBack(true);
                });
            }
        });
        if (savedInstanceState == null) oeffneLink(getIntent());
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        oeffneLink(intent);
    }

    /** tischdrift://raum/ABC234 oder tischdrift://strecke/ABC234 → passende Seite im Spiel */
    private void oeffneLink(Intent intent) {
        Uri u = intent == null ? null : intent.getData();
        if (u == null || !"tischdrift".equals(u.getScheme()) || u.getLastPathSegment() == null) return;
        String code = u.getLastPathSegment().toUpperCase(java.util.Locale.ROOT);
        if (!code.matches("[A-Z0-9]{6}")) return;
        String ziel = getBridge().getLocalUrl() + "/index.html?" + ("strecke".equals(u.getHost()) ? "t=" : "r=") + code;
        getBridge().getWebView().post(() -> getBridge().getWebView().loadUrl(ziel));
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) hideSystemBars();
    }

    private void hideSystemBars() {
        WindowInsetsControllerCompat controller = WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView());
        controller.setSystemBarsBehavior(WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
        controller.hide(WindowInsetsCompat.Type.systemBars());
    }
}
