
package com.rakshaq.web.controller;

import org.springframework.stereotype.Controller;
import org.springframework.web.bind.annotation.GetMapping;

@Controller
public class IpManagementPageController {

    @GetMapping("/ip-management")
    public String ipManagement() {
        return "ip-management";
    }
}
