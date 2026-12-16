package com.rakshaq.web.controller;

import org.springframework.stereotype.Controller;
import org.springframework.web.bind.annotation.GetMapping;

@Controller
public class InvestigationPageController {

    @GetMapping("/investigations")
    public String investigations() {
        return "investigations";
    }
}