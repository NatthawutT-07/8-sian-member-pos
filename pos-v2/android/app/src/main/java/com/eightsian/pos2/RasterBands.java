package com.eightsian.pos2;

import java.io.ByteArrayOutputStream;

/** Lossless row-width compression with no more GS-v-0 commands than the legacy
 * blank/nonblank framing. This reduces bytes without increasing printer parsing
 * or motor-start overhead. Every black dot and white row remains unchanged. */
final class RasterBands {
    static void write(ByteArrayOutputStream output, byte[] pixels, int rows) {
        if (rows < 1 || rows > 128 || pixels.length != rows * 72)
            throw new IllegalArgumentException("Invalid raster band");
        int[] widths = new int[rows];
        for (int y = 0; y < rows; y++) for (int x = 71; x >= 0; x--)
            if (pixels[y * 72 + x] != 0) { widths[y] = x + 1; break; }
        int budget = 1;
        for (int y = 1; y < rows; y++) if ((widths[y] == 0) != (widths[y - 1] == 0)) budget++;
        int[][] cost = new int[budget + 1][rows + 1];
        int[][] next = new int[budget + 1][rows];
        int[][] selectedWidth = new int[budget + 1][rows];
        final int infinity = 1000000000;
        for (int top = 0; top < rows; top++) cost[0][top] = infinity;
        for (int count = 1; count <= budget; count++) {
            for (int top = rows - 1; top >= 0; top--) {
                cost[count][top] = infinity;
                int width = 1;
                for (int end = top + 1; end <= rows; end++) {
                    width = Math.max(width, widths[end - 1]);
                    int candidate = 8 + width * (end - top) + cost[count - 1][end];
                    if (candidate <= cost[count][top]) {
                        cost[count][top] = candidate;
                        next[count][top] = end;
                        selectedWidth[count][top] = width;
                    }
                }
            }
        }
        for (int top = 0, count = budget; top < rows; count--) {
            int end = next[count][top], width = selectedWidth[count][top];
            byte[] header = {29, 118, 48, 0, (byte) width, 0, (byte) (end - top), 0};
            output.write(header, 0, header.length);
            for (int y = top; y < end; y++) output.write(pixels, y * 72, width);
            top = end;
        }
    }
}
