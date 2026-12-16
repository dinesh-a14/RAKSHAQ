package com.rakshaq.web.controller;

import org.springframework.stereotype.Controller;
import org.springframework.web.bind.annotation.GetMapping;

@Controller
public class RiskAnalysisPageController {

    @GetMapping("/risk-analysis")
    public String riskAnalysis() {
        return "risk-analysis";
    }
}