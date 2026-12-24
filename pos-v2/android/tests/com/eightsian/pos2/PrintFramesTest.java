package com.eightsian.pos2;

import java.util.Arrays;

public class PrintFramesTest {
    public static void main(String[] args) {
        byte[] image = {27, 64, 27, 97, 0, 1, 2, 3};
        if (!Arrays.equals(PrintFrames.finish(image, true), new byte[]{27,64,27,97,0,1,2,3,27,100,4,29,86,1})) throw new AssertionError("Feed/cut differs from POS1 framing");
        if (!Arrays.equals(PrintFrames.finish(image, false), new byte[]{27,64,27,97,0,1,2,3,27,100,4})) throw new AssertionError("Feed-only print changed");
        if (!Arrays.equals(image, new byte[]{27,64,27,97,0,1,2,3})) throw new AssertionError("Image modified");
        System.out.println("PASS: receipt bytes preserved, feeds four lines, optional partial cut matches POS1");
    }
}
