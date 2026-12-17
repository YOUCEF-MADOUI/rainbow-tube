package com.lvrgames.rainbowtubes;

import android.app.Activity;
import android.content.Context;
import android.content.SharedPreferences;
import android.content.pm.ApplicationInfo;
import android.graphics.Color;
import android.os.Build;
import android.os.Bundle;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.view.WindowInsets;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;
import android.widget.FrameLayout;
import android.window.OnBackInvokedDispatcher;

/** Affiche le jeu (assets/index.html) en plein écran. Aucun accès Internet, aucune bibliothèque externe. */
public class MainActivity extends Activity {
    private static final int FOND = Color.rgb(0x16, 0x1C, 0x3B);
    private WebView web;

    @Override
    protected void onCreate(Bundle etat) {
        super.onCreate(etat);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);

        FrameLayout cadre = new FrameLayout(this);
        cadre.setBackgroundColor(FOND);
        web = new WebView(this);
        web.setBackgroundColor(FOND);
        web.setOverScrollMode(WebView.OVER_SCROLL_NEVER);
        web.getSettings().setJavaScriptEnabled(true);
        web.getSettings().setTextZoom(100);
        web.getSettings().setMediaPlaybackRequiresUserGesture(false);
        web.addJavascriptInterface(new Pont(this), "Android");
        cadre.addView(web);
        // Garde le jeu hors de l'encoche et des barres système.
        cadre.setOnApplyWindowInsetsListener((v, i) -> {
            if (Build.VERSION.SDK_INT >= 30) {
                android.graphics.Insets b = i.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout());
                v.setPadding(b.left, b.top, b.right, b.bottom);
            } else {
                v.setPadding(i.getSystemWindowInsetLeft(), i.getSystemWindowInsetTop(), i.getSystemWindowInsetRight(), i.getSystemWindowInsetBottom());
            }
            return i.consumeSystemWindowInsets();   // déjà appliquées ici : évite une double marge dans la page
        });
        setContentView(cadre);

        if (Build.VERSION.SDK_INT >= 33) {
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(OnBackInvokedDispatcher.PRIORITY_DEFAULT, this::retour);
        }
        web.loadUrl("file:///android_asset/index.html");
    }

    private void retour() {
        web.evaluateJavascript("window.retour ? window.retour() : false", r -> { if (!"true".equals(r)) finish(); });
    }

    @Override
    @SuppressWarnings("deprecation")
    public void onBackPressed() { retour(); }       // Android 12 et antérieurs

    @Override
    protected void onPause() { web.onPause(); super.onPause(); }

    @Override
    protected void onResume() { super.onResume(); web.onResume(); }

    @Override
    protected void onDestroy() { web.destroy(); super.onDestroy(); }

    /** Fonctions accessibles depuis le jeu : sauvegarde, vibrations et mode essai. */
    static final class Pont {
        private final SharedPreferences prefs;
        private final Vibrator vibreur;
        private final boolean essai;

        Pont(Context c) {
            prefs = c.getSharedPreferences("sauvegarde", MODE_PRIVATE);
            vibreur = (Vibrator) c.getSystemService(VIBRATOR_SERVICE);
            essai = (c.getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE) != 0;
        }
        /** Vrai dans une version de test (debug) : le jeu montre alors les fausses publicités d'essai. */
        @JavascriptInterface public boolean modeEssai() { return essai; }
        @JavascriptInterface public String lire() { return prefs.getString("json", ""); }
        @JavascriptInterface public void ecrire(String json) { prefs.edit().putString("json", json).apply(); }
        @JavascriptInterface public void vibrer(int ms) {
            if (vibreur != null && vibreur.hasVibrator())
                vibreur.vibrate(VibrationEffect.createOneShot(Math.max(1, Math.min(ms, 200)), VibrationEffect.DEFAULT_AMPLITUDE));
        }
    }
}
