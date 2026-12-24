package com.eightsian.pos2;

import java.io.ByteArrayOutputStream;

final class PrintFrames {
    static byte[] finish(byte[] image, boolean cut) {
        ByteArrayOutputStream output = new ByteArrayOutputStream();
        output.write(image, 0, image.length);
        output.write(27); output.write(100); output.write(4);
        if (cut) { output.write(29); output.write(86); output.write(1); }
        return output.toByteArray();
    }
}
