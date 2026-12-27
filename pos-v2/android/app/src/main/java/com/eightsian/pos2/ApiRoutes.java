package com.eightsian.pos2;

final class ApiRoutes {
    static boolean allowed(String route, String method) {
        String id = "[a-fA-F0-9-]{36}";
        if (method.equals("GET")) return route.matches("me|catalog|kitchen(?:/reasons)?|bills(?:\\?status=(?:OPEN|PAID))?|bills/" + id);
        if (method.equals("POST")) return route.matches("login|logout|bills|bills/" + id + "/(?:items|pay|change-requests)|kitchen/" + id + "/cancel|hardware/prints");
        if (method.equals("PATCH")) return route.matches("(?:kitchen|hardware/prints)/" + id);
        return false;
    }
}
