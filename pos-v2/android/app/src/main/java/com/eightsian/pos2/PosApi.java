package com.eightsian.pos2;

import org.json.*;
import javax.net.ssl.HttpsURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.io.*;
import java.util.*;

final class PosApi {
    static final String ORIGIN = "https://api.8sianracha.com";
    private String cookie = "";
    synchronized JSONObject request(JSONObject input) throws Exception {
        String route = input.getString("route");
        String method = input.optString("method", "GET");
        if (!ApiRoutes.allowed(route, method)) throw new Exception("คำขอ POS V2 ไม่ถูกต้อง");
        Object body = input.opt("body");
        HttpsURLConnection connection = (HttpsURLConnection) new URL(ORIGIN + "/api/pos2/" + route).openConnection();
        try {
            connection.setConnectTimeout(15000); connection.setReadTimeout(15000);
            connection.setInstanceFollowRedirects(false); connection.setRequestMethod(method);
            connection.setRequestProperty("Origin", ORIGIN);
            if (!cookie.isEmpty()) connection.setRequestProperty("Cookie", cookie);
            if (!method.equals("GET")) {
                if (!(body instanceof JSONObject)) throw new Exception("ข้อมูลคำขอไม่ถูกต้อง");
                byte[] bytes = body.toString().getBytes(StandardCharsets.UTF_8);
                if (bytes.length > 8192) throw new Exception("คำขอใหญ่เกินกำหนด");
                connection.setRequestProperty("Content-Type", "application/json"); connection.setDoOutput(true);
                try (OutputStream out = connection.getOutputStream()) { out.write(bytes); }
            }
            int status = connection.getResponseCode();
            if (status >= 300 && status < 400) throw new Exception("API เปลี่ยนเส้นทาง กรุณาตรวจ backend");
            for (Map.Entry<String, List<String>> entry : connection.getHeaderFields().entrySet()) {
                if ("Set-Cookie".equalsIgnoreCase(entry.getKey())) for (String value : entry.getValue()) {
                    if (value.startsWith("__Host-pos2_session=") || value.startsWith("pos2_session=")) cookie = value.split(";", 2)[0];
                }
            }
            if (status == 401 || (route.equals("logout") && status < 300)) cookie = "";
            InputStream stream = status >= 400 ? connection.getErrorStream() : connection.getInputStream();
            if (stream == null) throw new Exception("ไม่ได้รับข้อมูลจาก backend");
            ByteArrayOutputStream bytes = new ByteArrayOutputStream();
            try (InputStream in = stream) {
                byte[] chunk = new byte[8192]; int count;
                while ((count = in.read(chunk)) != -1) {
                    if (bytes.size() + count > 4000000) throw new Exception("ข้อมูลตอบกลับใหญ่เกินกำหนด");
                    bytes.write(chunk, 0, count);
                }
            }
            Object data = new JSONTokener(bytes.toString("UTF-8")).nextValue();
            return new JSONObject().put("ok", status >= 200 && status < 300).put("status", status).put("data", data);
        } finally { connection.disconnect(); }
    }
    JSONObject checked(String route, String method, JSONObject body) throws Exception {
        JSONObject result = request(new JSONObject().put("route", route).put("method", method).put("body", body));
        if (!result.getBoolean("ok")) throw new Exception(result.getJSONObject("data").optString("message", "ทำรายการไม่สำเร็จ"));
        return result.getJSONObject("data");
    }
    void requireSession() throws Exception { checked("me", "GET", null); }
}
