
package com.rakshaq.web.controller;

import org.springframework.stereotype.Controller;
import org.springframework.web.bind.annotation.GetMapping;

@Controller
public class ActivityMonitoringPageController {

    @GetMapping("/activity-monitoring")
    public String activityMonitoring() {
        return "activity-monitoring";
    }
}
