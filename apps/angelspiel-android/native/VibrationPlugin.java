package de.soyandsoul.angelspiel;

import android.content.Context;
import android.media.AudioAttributes;
import android.os.Build;
import android.os.VibrationAttributes;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.os.VibratorManager;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * Vibration direkt über Android statt über navigator.vibrate: Der Browser-Baustein der App verschluckt sie zum Beispiel
 * bei stummgeschaltetem Handy und kennt keine Stärke. Aufruf im Spiel: shared/vibrate.js
 */
@CapacitorPlugin(name = "Vibration")
public class VibrationPlugin extends Plugin {

    private Vibrator vibrator() {
        if (Build.VERSION.SDK_INT >= 31) {
            VibratorManager m = (VibratorManager) getContext().getSystemService(Context.VIBRATOR_MANAGER_SERVICE);
            return m == null ? null : m.getDefaultVibrator();
        }
        return (Vibrator) getContext().getSystemService(Context.VIBRATOR_SERVICE);
    }

    /** pattern: Millisekunden im Wechsel an, aus, an …; strength: 0 bis 1 */
    @PluginMethod
    public void play(PluginCall call) {
        JSObject out = new JSObject();
        try {
            Vibrator v = vibrator();
            boolean has = v != null && v.hasVibrator();
            out.put("vibrator", has);
            JSArray p = call.getArray("pattern");
            if (has && p != null && p.length() > 0) {
                int amp = (int) Math.max(1, Math.min(255, Math.round(call.getDouble("strength", 1.0) * 255)));
                long[] t = new long[p.length() + 1];
                int[] a = new int[p.length() + 1];
                for (int i = 0; i < p.length(); i++) {
                    t[i + 1] = Math.max(1, Math.min(2000, p.getLong(i)));
                    a[i + 1] = i % 2 == 0 ? amp : 0;
                }
                start(v, t, a);
            }
            call.resolve(out);
        } catch (Exception e) {
            call.reject("Vibration: " + e.getMessage());
        }
    }

    @SuppressWarnings("deprecation")
    private void start(Vibrator v, long[] t, int[] a) {
        AudioAttributes game = new AudioAttributes.Builder()
            .setUsage(AudioAttributes.USAGE_GAME)
            .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
            .build();
        if (Build.VERSION.SDK_INT >= 26) {
            VibrationEffect e = v.hasAmplitudeControl() ? VibrationEffect.createWaveform(t, a, -1) : VibrationEffect.createWaveform(t, -1);
            if (Build.VERSION.SDK_INT >= 33) v.vibrate(e, VibrationAttributes.createForUsage(VibrationAttributes.USAGE_MEDIA));
            else v.vibrate(e, game);
        } else {
            v.vibrate(t, -1, game);
        }
    }
}
