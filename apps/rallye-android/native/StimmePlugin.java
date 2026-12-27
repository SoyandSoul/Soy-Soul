package de.soyandsoul.rallye;

import android.media.AudioAttributes;
import android.speech.tts.TextToSpeech;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.util.Locale;

/** Der Beifahrer: spricht die Kurvenansagen mit der Sprachausgabe des Handys. Aufruf im Spiel: shared/klang.js */
@CapacitorPlugin(name = "Stimme")
public class StimmePlugin extends Plugin {

    private TextToSpeech tts;
    private boolean bereit;

    @Override
    public void load() {
        tts = new TextToSpeech(getContext(), status -> {
            if (status != TextToSpeech.SUCCESS) return;
            int r = tts.setLanguage(Locale.GERMANY);
            if (r == TextToSpeech.LANG_MISSING_DATA || r == TextToSpeech.LANG_NOT_SUPPORTED) return;
            tts.setSpeechRate(1.35f);
            tts.setAudioAttributes(new AudioAttributes.Builder()
                .setUsage(AudioAttributes.USAGE_GAME)
                .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
                .build());
            bereit = true;
        });
    }

    @PluginMethod
    public void sprich(PluginCall call) {
        String text = call.getString("text", "");
        if (bereit && text != null && !text.isEmpty()) {
            tts.speak(text.substring(0, Math.min(120, text.length())), TextToSpeech.QUEUE_FLUSH, null, "ansage");
        }
        call.resolve();
    }

    @PluginMethod
    public void still(PluginCall call) {
        if (bereit) tts.stop();
        call.resolve();
    }

    @Override
    protected void handleOnDestroy() {
        if (tts != null) tts.shutdown();
    }
}
