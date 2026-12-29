package com.eightsian.pos2;

import android.content.Context;
import android.graphics.*;
import android.net.Uri;
import android.text.Layout;
import android.text.StaticLayout;
import android.text.TextPaint;
import java.io.ByteArrayOutputStream;
import java.util.*;
import org.json.*;

/** Physical printer dots, not CSS pixels or Android dp. Thai shaping is performed
 * by StaticLayout with font padding so tone marks are never cropped. */
final class ThermalPage {
    static final int WIDTH = 576, MARGIN = 16, CONTENT = WIDTH - 2 * MARGIN;
    private final List<Draw> commands = new ArrayList<>();
    private final List<Bitmap> images = new ArrayList<>();
    private int y = 8;
    private interface Painter { void draw(Canvas canvas); }
    private static final class Draw {
        final int top, bottom;
        final Painter painter;
        Draw(int top, int bottom, Painter painter) { this.top = top; this.bottom = bottom; this.painter = painter; }
    }
    private StaticLayout layout(String value, int width, int size, boolean bold, Layout.Alignment alignment) {
        TextPaint paint = new TextPaint(Paint.ANTI_ALIAS_FLAG);
        paint.setColor(Color.BLACK); paint.setTextSize(size);
        paint.setTypeface(Typeface.create(bold ? "sans-serif" : "sans-serif-medium", bold ? Typeface.BOLD : Typeface.NORMAL));
        // Thicken text only; leave QR modules and their quiet zone pixel-exact.
        paint.setFakeBoldText(true);
        paint.setStyle(Paint.Style.FILL_AND_STROKE);
        paint.setStrokeWidth(0.35f);
        paint.setTextLocale(Locale.forLanguageTag("th-TH"));
        return StaticLayout.Builder.obtain(value, 0, value.length(), paint, width)
            .setAlignment(alignment).setIncludePad(true)
            .setBreakStrategy(Layout.BREAK_STRATEGY_SIMPLE)
            .setHyphenationFrequency(Layout.HYPHENATION_FREQUENCY_NONE).build();
    }
    private int addText(String value, int x, int top, int width, int size, boolean bold, Layout.Alignment align) {
        StaticLayout text = layout(value, width, size, bold, align);
        commands.add(new Draw(top, top + text.getHeight(), canvas -> {
            canvas.save(); canvas.translate(x, top); text.draw(canvas); canvas.restore();
        }));
        return text.getHeight();
    }
    private void text(String value, int size, boolean bold, boolean center) {
        y += addText(value, MARGIN, y, CONTENT, size, bold, center ? Layout.Alignment.ALIGN_CENTER : Layout.Alignment.ALIGN_NORMAL);
        checkHeight();
    }
    private void pair(String left, String right, int size, boolean bold) {
        int a = addText(left, MARGIN, y, CONTENT / 2, size, bold, Layout.Alignment.ALIGN_NORMAL);
        int b = addText(right, MARGIN + CONTENT / 2, y, CONTENT / 2, size, bold, Layout.Alignment.ALIGN_OPPOSITE);
        y += Math.max(a, b); checkHeight();
    }
    private void rule() {
        y += 5; final int top = y;
        Paint black = new Paint(); black.setColor(Color.BLACK);
        commands.add(new Draw(top, top + 1, canvas -> canvas.drawRect(MARGIN, top, WIDTH - MARGIN, top + 1, black)));
        y += 6;
    }
    private void checkHeight() { if (y > 24000) throw new IllegalArgumentException("Receipt too long"); }
    private void qr(JSONObject qr) throws Exception {
        final int size = qr.getInt("size"), unit = qr.getInt("unit");
        final String bits = qr.getString("bits");
        if (size < 21 || size > 177 || unit < 1 || unit > 12 || bits.length() != size * size || !bits.matches("[01]+"))
            throw new IllegalArgumentException("Invalid QR modules");
        final int extent = (size + 8) * unit, left = (WIDTH - extent) / 2, top = y;
        if (extent > CONTENT) throw new IllegalArgumentException("QR exceeds paper width");
        final Paint black = new Paint(); black.setColor(Color.BLACK); black.setAntiAlias(false);
        commands.add(new Draw(top, top + extent, canvas -> {
            for (int row = 0; row < size; row++) for (int col = 0; col < size; col++)
                if (bits.charAt(row * size + col) == '1')
                    canvas.drawRect(left + (col + 4) * unit, top + (row + 4) * unit,
                        left + (col + 5) * unit, top + (row + 5) * unit, black);
        }));
        y += extent + 4; text("สแกนเพื่อสั่งอาหาร", 24, true, true); y += 4;
    }
    private void logo(Context context, String url) throws Exception {
        if (!url.startsWith(MainActivity.LOCAL + "web/assets/")) throw new IllegalArgumentException("Invalid logo asset");
        String path = Uri.parse(url).getPath().substring("/assets/".length());
        if (path.contains("..") || !path.matches("[a-zA-Z0-9_./-]+")) throw new IllegalArgumentException("Invalid logo path");
        BitmapFactory.Options options = new BitmapFactory.Options(); options.inScaled = false; options.inSampleSize = 4;
        final Bitmap image;
        try (java.io.InputStream stream = context.getAssets().open(path)) { image = BitmapFactory.decodeStream(stream, null, options); }
        if (image == null) throw new IllegalArgumentException("Logo unavailable");
        image.setDensity(Bitmap.DENSITY_NONE); images.add(image);
        final int logoWidth = 256;
        final int logoHeight = Math.max(1, Math.round(logoWidth * (float) image.getHeight() / image.getWidth()));
        final int top = y; final Rect target = new Rect((WIDTH - logoWidth) / 2, top, (WIDTH + logoWidth) / 2, top + logoHeight);
        final Paint paint = new Paint(Paint.FILTER_BITMAP_FLAG);
        commands.add(new Draw(top, top + logoHeight, canvas -> canvas.drawBitmap(image, null, target, paint)));
        y += logoHeight + 8;
    }
    private void document(Context context, JSONObject doc) throws Exception {
        String mode = doc.getString("mode");
        if (mode.equals("TEST")) {
            text(doc.getString("title"), 28, true, true);
            text(doc.getString("footer"), 24, true, true);
            text(doc.getString("printedAt"), 22, false, true);
            y += 12; return;
        }
        if (!(mode.equals("ENTRY") || mode.equals("RECEIPT"))) throw new IllegalArgumentException("Invalid document type");
        boolean entry = mode.equals("ENTRY"); JSONObject shop = doc.getJSONObject("shop");
        if (entry) qr(doc.getJSONObject("qr")); else logo(context, shop.getString("logo"));
        text(shop.getString("name"), 28, true, true);
        if (!entry) { text(shop.getString("address"), 20, false, true); text(shop.getString("phone"), 20, false, true); }
        text(doc.getString("title"), 26, true, true); y += 5;
        pair("โต๊ะ : " + doc.getString("tableLabel"), "จำนวน : " + doc.getInt("guests") + " ท่าน", 24, true);
        text("ชื่อพนักงาน : " + doc.getString("staff"), 22, false, false);
        text("พิมพ์ : " + doc.getString("printedAt"), 20, false, false);
        rule(); text("รายการ", 24, true, false);
        JSONArray items = doc.getJSONArray("items");
        if (items.length() > 400) throw new IllegalArgumentException("Too many receipt lines");
        for (int i = 0; i < items.length(); i++) {
            JSONObject item = items.getJSONObject(i);
            int a = addText(String.valueOf(item.getInt("quantity")), MARGIN, y, 44, 24, true, Layout.Alignment.ALIGN_NORMAL);
            int b = addText(item.getString("name"), MARGIN + 58, y, 308, 24, true, Layout.Alignment.ALIGN_NORMAL);
            int c = addText(item.getString("amount"), MARGIN + 380, y, 164, 24, true, Layout.Alignment.ALIGN_OPPOSITE);
            y += Math.max(a, Math.max(b, c)) + 3; checkHeight();
        }
        rule(); pair(doc.getString("totalLabel"), doc.getString("total"), 28, true);
        JSONArray payments = doc.getJSONArray("payments");
        for (int i = 0; i < payments.length(); i++) {
            JSONObject line = payments.getJSONObject(i); pair(line.getString("label"), line.getString("value"), 22, false);
        }
        y += 8; text(doc.getString("footer"), entry ? 20 : 24, !entry, true); y += 12;
    }
    static byte[] render(Context context, JSONObject doc) throws Exception {
        ThermalPage page = new ThermalPage();
        Bitmap strip = null;
        try {
            page.document(context, doc); page.checkHeight();
            ByteArrayOutputStream output = new ByteArrayOutputStream();
            output.write(new byte[]{27, 64, 27, 97, 0});
            strip = Bitmap.createBitmap(WIDTH, 128, Bitmap.Config.ARGB_8888); strip.setDensity(Bitmap.DENSITY_NONE);
            Canvas canvas = new Canvas(strip); int[] colors = new int[WIDTH * 128];
            for (int top = 0; top < page.y; top += 128) {
                int rows = Math.min(128, page.y - top);
                canvas.drawColor(Color.WHITE); canvas.save(); canvas.translate(0, -top);
                for (Draw draw : page.commands) if (draw.bottom > top && draw.top < top + rows) draw.painter.draw(canvas);
                canvas.restore(); strip.getPixels(colors, 0, WIDTH, 0, 0, WIDTH, rows);
                byte[] pixels = new byte[72 * rows];
                for (int row = 0; row < rows; row++) for (int col = 0; col < WIDTH; col++) {
                    int color = colors[row * WIDTH + col];
                    int gray = (Color.red(color) * 299 + Color.green(color) * 587 + Color.blue(color) * 114) / 1000;
                    if (gray < 220) pixels[row * 72 + col / 8] |= (byte) (128 >> (col % 8));
                }
                RasterBands.write(output, pixels, rows);
            }
            return output.toByteArray();
        } finally {
            if (strip != null) strip.recycle();
            for (Bitmap image : page.images) image.recycle();
        }
    }
}
