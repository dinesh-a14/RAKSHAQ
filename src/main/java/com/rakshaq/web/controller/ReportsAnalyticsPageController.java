
package com.rakshaq.web.controller;

import org.springframework.stereotype.Controller;
import org.springframework.web.bind.annotation.GetMapping;

@Controller
public class ReportsAnalyticsPageController {

    @GetMapping("/reports-analytics")
    public String reportsAnalytics() {
        return "reports-analytics";
    }
}
