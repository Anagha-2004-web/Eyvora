package com.eyvora;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;

@SpringBootApplication(scanBasePackages = "com.eyvora")
public class EyvoraApplication {

    public static void main(String[] args) {
        SpringApplication.run(EyvoraApplication.class, args);
    }
}
