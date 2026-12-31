package com.eightsian.pos2;

import android.app.Activity;
import android.os.Bundle;
import android.webkit.*;
import android.net.Uri;
import android.widget.FrameLayout;
import android.content.pm.PackageManager;
import org.json.*;
import java.io.ByteArrayInputStream;
import java.util.concurrent.*;

public final class MainActivity extends Activity {
    static final String LOCAL = "https://appassets.androidplatform.net/assets/";
    private final ExecutorService network = Executors.newFixedThreadPool(2);
    private final ExecutorService hardware = Executors.newSingleThreadExecutor();
    private final PosApi api = new PosApi();
    private WebView web;
    private BlePrinter bluetooth;
    private ReceiptRenderer renderer;
    private CompletableFuture<Boolean> permission;

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        getWindow().addFlags(android.view.WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        FrameLayout root = new FrameLayout(this);
        setContentView(root);
        root.setOnApplyWindowInsetsListener((view, insets) -> {
            view.setPadding(insets.getSystemWindowInsetLeft(), insets.getSystemWindowInsetTop(), insets.getSystemWindowInsetRight(), insets.getSystemWindowInsetBottom());
            return insets;
        });
        web = new WebView(this); configure(web); root.addView(web, new FrameLayout.LayoutParams(-1, -1));
        bluetooth = new BlePrinter(this, getPreferences(0)); renderer = new ReceiptRenderer(this, root);
        web.addJavascriptInterface(new Bridge(), "Pos2Native");
        web.loadUrl(LOCAL + "web/index.html");
    }
    private static boolean isMain(String url) {
        if (url == null) return false;
        Uri uri = Uri.parse(url);
        return "https".equals(uri.getScheme()) && "appassets.androidplatform.net".equals(uri.getHost())
            && "/assets/web/index.html".equals(uri.getPath()) && uri.getQuery() == null;
    }
    void configure(WebView view) {
        WebSettings settings = view.getSettings();
        settings.setJavaScriptEnabled(true); settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false); settings.setAllowContentAccess(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        settings.setJavaScriptCanOpenWindowsAutomatically(false); settings.setSupportMultipleWindows(false);
        view.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView w, WebResourceRequest request) {
                return !isMain(request.getUrl().toString());
            }
            @Override public WebResourceResponse shouldInterceptRequest(WebView w, WebResourceRequest request) {
                String url = request.getUrl().toString();
                if (!request.isForMainFrame() && "GET".equals(request.getMethod())
                        && url.startsWith(PosApi.ORIGIN + "/api/pos2/menu-images/")
                        && request.getUrl().getPath().matches("/api/pos2/menu-images/[a-fA-F0-9-]{36}/[a-fA-F0-9-]{36}")) {
                    return null;
                }
                if (!url.startsWith(LOCAL)) return emptyResponse();
                String file = Uri.decode(url.substring(LOCAL.length()).split("[?#]", 2)[0]);
                if (!file.matches("[a-zA-Z0-9_./-]+") || file.contains("..")) return emptyResponse();
                try {
                    String mime = file.endsWith(".js") ? "application/javascript" : file.endsWith(".css") ? "text/css" : file.endsWith(".html") ? "text/html" : "application/octet-stream";
                    WebResourceResponse response = new WebResourceResponse(mime, "UTF-8", getAssets().open(file));
                    java.util.Map<String, String> headers = new java.util.HashMap<>();
                    headers.put("Content-Security-Policy", "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: " + PosApi.ORIGIN + "/api/pos2/menu-images/; connect-src 'none'; frame-src 'none'; object-src 'none'; base-uri 'none'");
                    headers.put("X-Content-Type-Options", "nosniff"); response.setResponseHeaders(headers);
                    return response;
                } catch (Exception ignored) { return emptyResponse(); }
            }
            @Override public void onReceivedSslError(WebView w, SslErrorHandler handler, android.net.http.SslError error) { handler.cancel(); }
        });
    }
    private WebResourceResponse emptyResponse() {
        return new WebResourceResponse("text/plain", "UTF-8", 403, "Forbidden", java.util.Collections.emptyMap(), new ByteArrayInputStream(new byte[0]));
    }
    final class Bridge {
        @JavascriptInterface public void postMessage(String message) {
            if (message == null || message.length() > 16000) return;
            runOnUiThread(() -> {
                if (!isMain(web.getUrl())) return;
                try {
                    String action = new JSONObject(message).getString("action");
                    (action.equals("api") ? network : hardware).execute(() -> dispatch(message));
                } catch (Exception ignored) {}
            });
        }
    }
    private void dispatch(String message) {
        int id = 0; JSONObject result = new JSONObject();
        try {
            JSONObject request = new JSONObject(message); id = request.getInt("id");
            JSONObject input = request.optJSONObject("input"); if (input == null) input = new JSONObject();
            Object value;
            switch (request.getString("action")) {
                case "api": value = api.request(input); break;
                case "settings": value = new JSONObject(getPreferences(0).getString("hardware", "{}")); break;
                case "listPrinters":
                    api.requireSession(); ensureBluetoothPermission();
                    value = bluetooth.execute(new JSONObject().put("action", "list")); break;
                case "connectPrinter":
                    api.requireSession(); ensureBluetoothPermission();
                    bluetooth.execute(new JSONObject().put("action", "probe").put("deviceId", input.getString("deviceId")));
                    value = new JSONObject(getPreferences(0).getString("hardware", "{}"))
                        .put("deviceId", input.getString("deviceId")).put("name", input.optString("name"));
                    getPreferences(0).edit().putString("hardware", value.toString()).commit(); break;
                case "configurePrinter":
                    api.requireSession();
                    if (!(input.opt("cut") instanceof Boolean)) throw new Exception("ตั้งค่าเครื่องพิมพ์ไม่ถูกต้อง");
                    value = new JSONObject(getPreferences(0).getString("hardware", "{}"))
                        .put("cut", input.getBoolean("cut"));
                    getPreferences(0).edit().putString("hardware", value.toString()).commit(); break;
                case "printBill": value = print(input, false); break;
                case "testPrint": value = print(input, true); break;
                default: throw new Exception("คำสั่งอุปกรณ์ไม่ถูกต้อง");
            }
            result.put("ok", true).put("value", value);
        } catch (Exception error) {
            try { result.put("ok", false).put("error", error.getMessage() == null ? "ดำเนินการไม่สำเร็จ" : error.getMessage()); } catch (Exception ignored) {}
        }
        final int replyId = id; final String json = result.toString();
        runOnUiThread(() -> { if (web != null) web.evaluateJavascript("window.__pos2NativeResult(" + replyId + "," + json + ")", null); });
    }
    private JSONObject print(JSONObject input, boolean test) throws Exception {
        api.requireSession(); ensureBluetoothPermission();
        JSONObject settings = new JSONObject(getPreferences(0).getString("hardware", "{}"));
        String deviceId = settings.optString("deviceId");
        if (deviceId.isEmpty()) throw new Exception("เลือกเครื่องพิมพ์ในหน้าอุปกรณ์ก่อน");
        JSONObject data = new JSONObject().put("test", test);
        String billId = input.optString("billId");
        if (!test) {
            if (!billId.matches("[a-fA-F0-9-]{36}")) throw new Exception("รหัสบิลไม่ถูกต้อง");
            JSONObject bill = api.checked("bills/" + billId, "GET", null).getJSONObject("bill");
            String mode = input.optString("mode", bill.getString("status").equals("OPEN") ? "ENTRY" : "RECEIPT");
            if (!(mode.equals("ENTRY") || mode.equals("RECEIPT"))) throw new Exception("ประเภทใบพิมพ์ไม่ถูกต้อง");
            if (mode.equals("ENTRY") != bill.getString("status").equals("OPEN")) throw new Exception("สถานะบิลเปลี่ยนไป กรุณาตรวจสอบก่อนพิมพ์");
            data.put("bill", bill);
            data.put("mode", mode);
        }
        // Record before any printer bytes. No retry of a possibly completed physical print.
        String key = input.getString("key");
        if (!key.matches("[a-fA-F0-9-]{36}")) throw new Exception("รหัสงานพิมพ์ไม่ถูกต้อง");
        JSONObject claim = new JSONObject().put("key", key).put("kind", test ? "TEST" : data.getString("mode"));
        if (!test) claim.put("billId", billId);
        JSONObject acknowledged = api.checked("hardware/prints", "POST", claim);
        if (acknowledged.optBoolean("replayed")) throw new Exception("งานนี้เคยถูกส่งแล้ว ตรวจเครื่องพิมพ์ก่อนพิมพ์ใหม่");
        String jobId = acknowledged.getJSONObject("job").getString("id");
        getPreferences(0).edit().putString("lastPrint", new JSONObject().put("jobId", jobId).put("status", "REQUESTED").toString()).commit();
        boolean writing = false;
        try {
            byte[] image = android.util.Base64.decode(renderer.render(data), android.util.Base64.DEFAULT);
            String bytes = android.util.Base64.encodeToString(PrintFrames.finish(image, settings.optBoolean("cut", true)), android.util.Base64.NO_WRAP);
            writing = true;
            JSONObject transfer = bluetooth.execute(new JSONObject().put("action", "write").put("deviceId", deviceId).put("base64", bytes));
            String warning = "";
            try { api.checked("hardware/prints/" + jobId, "PATCH", new JSONObject().put("status", "SENT")); }
            catch (Exception error) { warning = "ส่งข้อมูลเข้าเครื่องพิมพ์แล้ว แต่บันทึกผลกับ server ไม่สำเร็จ อย่าพิมพ์ซ้ำจนกว่าจะตรวจใบเดิม"; }
            getPreferences(0).edit().putString("lastPrint", new JSONObject().put("jobId", jobId).put("status", "SENT").toString()).commit();
            return new JSONObject().put("sent", true).put("warning", warning).put("transfer", transfer);
        } catch (Exception error) {
            String status = writing ? "UNKNOWN" : "FAILED";
            try { api.checked("hardware/prints/" + jobId, "PATCH", new JSONObject().put("status", status)); } catch (Exception ignored) {}
            getPreferences(0).edit().putString("lastPrint", new JSONObject().put("jobId", jobId).put("status", status).toString()).commit();
            throw new Exception((writing ? "อาจพิมพ์ไปบางส่วน กรุณาตรวจใบเดิมก่อนพิมพ์ซ้ำ: " : "ยังไม่ส่งข้อมูลพิมพ์: ") + error.getMessage());
        }
    }
    private void ensureBluetoothPermission() throws Exception {
        String[] names = android.os.Build.VERSION.SDK_INT >= 31
            ? new String[]{"android.permission.BLUETOOTH_SCAN", "android.permission.BLUETOOTH_CONNECT"}
            : new String[]{"android.permission.ACCESS_FINE_LOCATION", "android.permission.ACCESS_COARSE_LOCATION"};
        boolean granted = true;
        for (String name : names) if (checkSelfPermission(name) != PackageManager.PERMISSION_GRANTED) granted = false;
        if (granted) return;
        permission = new CompletableFuture<>();
        runOnUiThread(() -> requestPermissions(names, 41));
        if (!permission.get(45, TimeUnit.SECONDS)) throw new Exception("กรุณาอนุญาต Bluetooth / อุปกรณ์ใกล้เคียง แล้วลองใหม่");
    }
    @Override public void onRequestPermissionsResult(int requestCode, String[] names, int[] grants) {
        super.onRequestPermissionsResult(requestCode, names, grants);
        if (requestCode == 41 && permission != null) {
            boolean granted = grants.length > 0;
            for (int result : grants) granted &= result == PackageManager.PERMISSION_GRANTED;
            permission.complete(granted);
        }
    }
    @Override public void onBackPressed() {
        new android.app.AlertDialog.Builder(this).setMessage("ปิด POS V2? หากมีรายการรอยืนยัน ให้ตรวจรายการเดิมเมื่อเปิดใหม่")
            .setPositiveButton("ปิด", (dialog, which) -> finish()).setNegativeButton("ยกเลิก", null).show();
    }
    @Override protected void onDestroy() {
        network.shutdownNow(); hardware.shutdownNow();
        if (web != null) { web.removeJavascriptInterface("Pos2Native"); web.destroy(); web = null; }
        if (renderer != null) renderer.destroy();
        super.onDestroy();
    }
}
