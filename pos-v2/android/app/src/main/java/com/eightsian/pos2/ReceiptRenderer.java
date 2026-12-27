package com.eightsian.pos2;

import android.webkit.*;
import android.widget.FrameLayout;
import java.util.concurrent.*;
import java.util.concurrent.atomic.AtomicInteger;
import org.json.JSONObject;

/** The asset WebView supplies trusted receipt data/QR modules only. All printer
 * pixels are painted natively at 576 dots, independent of tablet screen density. */
final class ReceiptRenderer {
    private final MainActivity activity;
    private final FrameLayout root;
    private final AtomicInteger sequence = new AtomicInteger();
    private WebView view;
    private boolean ready;
    private JSONObject input;
    private volatile int activeToken;
    private volatile CompletableFuture<String> result;

    ReceiptRenderer(MainActivity activity, FrameLayout root) { this.activity = activity; this.root = root; }

    String render(JSONObject data) throws Exception {
        CompletableFuture<String> job = new CompletableFuture<>();
        int token = sequence.incrementAndGet();
        activeToken = token; result = job;
        activity.runOnUiThread(() -> {
            input = data;
            if (view != null && ready) { prepare(token, data); return; }
            view = new WebView(activity);
            activity.configure(view);
            FrameLayout.LayoutParams params = new FrameLayout.LayoutParams(1, 1);
            params.leftMargin = -4000;
            root.addView(view, params);
            view.addJavascriptInterface(new Object() {
                @JavascriptInterface public void prepared(int replyToken, String document) {
                    CompletableFuture<String> target = result;
                    if (replyToken == activeToken && target != null) target.complete(document);
                }
                @JavascriptInterface public void failed(int replyToken, String error) {
                    CompletableFuture<String> target = result;
                    if (replyToken == activeToken && target != null) target.completeExceptionally(new Exception(error));
                }
            }, "NativeRender");
            view.setWebChromeClient(new WebChromeClient() {
                @Override public void onProgressChanged(WebView w, int progress) {
                    if (progress == 100 && !ready) { ready = true; prepare(activeToken, input); }
                }
            });
            view.loadUrl(MainActivity.LOCAL + "web/android/print/index.html");
        });
        try {
            JSONObject document = new JSONObject(job.get(40, TimeUnit.SECONDS));
            byte[] bytes = ThermalPage.render(activity, document);
            return android.util.Base64.encodeToString(bytes, android.util.Base64.NO_WRAP);
        } catch (Exception error) {
            activity.runOnUiThread(this::destroy);
            throw error;
        } finally { if (result == job) result = null; }
    }

    private void prepare(int token, JSONObject data) {
        String script = "(()=>{let tries=0;const run=()=>{if(typeof window.prepareRasterDocument!=='function'){if(++tries<200)return setTimeout(run,20);return NativeRender.failed(" + token + ",'Receipt module unavailable');}Promise.resolve().then(()=>window.prepareRasterDocument(" + data.toString() + ")).then(d=>NativeRender.prepared(" + token + ",JSON.stringify(d))).catch(e=>NativeRender.failed(" + token + ",String(e)));};run();})()";
        view.evaluateJavascript(script, null);
    }

    void destroy() {
        activeToken = sequence.incrementAndGet();
        CompletableFuture<String> target = result;
        if (target != null && !target.isDone()) target.completeExceptionally(new Exception("Print renderer closed"));
        ready = false;
        if (view != null) { root.removeView(view); view.removeJavascriptInterface("NativeRender"); view.destroy(); view = null; }
    }
}
