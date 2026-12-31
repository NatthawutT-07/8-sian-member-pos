package com.eightsian.pos2;

public class ApiRoutesTest {
    public static void main(String[] args) {
        String id = "20000000-0000-4000-8000-000000000001";
        String[][] valid = {
            {"GET", "shift"}, {"POST", "shift/open"}, {"POST", "shift/close"},
            {"GET", "me"}, {"POST", "login"}, {"POST", "logout"}, {"GET", "catalog"},
            {"GET", "bills?status=PAID"},
            {"GET", "bills?status=OPEN"}, {"GET", "bills/" + id}, {"POST", "bills"},
            {"POST", "bills/" + id + "/items"}, {"POST", "bills/" + id + "/pay"},
            {"POST", "bills/" + id + "/change-requests"},
            {"GET", "kitchen"}, {"PATCH", "kitchen/" + id},
            {"GET", "kitchen/reasons"}, {"POST", "kitchen/" + id + "/cancel"},
            {"POST", "hardware/prints"}, {"PATCH", "hardware/prints/" + id}
        };
        for (String[] request : valid) if (!ApiRoutes.allowed(request[1], request[0])) throw new AssertionError(request[1]);
        String[][] invalid = {
            {"POST", "shift"}, {"GET", "shift/close"}, {"POST", "shift/other"},
            {"GET", "../pos/products"}, {"POST", "../admin/login"}, {"GET", "https://evil.example"},
            {"GET", "//evil.example"}, {"GET", "bills?status=PAID&extra=1"}, {"DELETE", "catalog/" + id},
            {"POST", "me"}, {"GET", "hardware/prints"}, {"GET", "%2e%2e/pos"},
            {"GET", "bills/" + id + "#other"}, {"GET", "bills?status=ALL"}, {"POST", "order/token/items"},
            {"POST", "catalog"}, {"PUT", "catalog/" + id}
            , {"POST", "cancellation-reasons"}, {"GET", "cancellations"}, {"DELETE", "kitchen/" + id}
            , {"POST", "bill-changes/" + id + "/resolve"}, {"PUT", "bills/" + id}
        };
        for (String[] request : invalid) if (ApiRoutes.allowed(request[1], request[0])) throw new AssertionError(request[1]);
        System.out.println("PASS: native API supports POS2 routes only, rejects other versions, arbitrary URLs and unsupported methods");
    }
}
