package com.repairdesk;

import org.springframework.context.annotation.*;
import org.springframework.http.HttpStatus;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.core.userdetails.*;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.HttpStatusEntryPoint;

@Configuration @EnableMethodSecurity
class SecurityConfig {
    @Bean PasswordEncoder passwordEncoder() { return new BCryptPasswordEncoder(12); }
    @Bean UserDetailsService users(Store store) {
        return email->store.account(email.strip()).map(a->User.withUsername(a.email()).password(a.passwordHash()).roles(a.role().name()).build())
            .orElseThrow(()->new UsernameNotFoundException("Invalid email or password."));
    }
    @Bean SecurityFilterChain security(HttpSecurity http) throws Exception {
        http.authorizeHttpRequests(a->a.requestMatchers("/","/index.html","/styles.css","/app.js","/css/**","/js/**","/favicon.svg","/api/session","/api/portal/**","/actuator/health","/error").permitAll().anyRequest().authenticated())
            .formLogin(f->f.loginProcessingUrl("/api/auth/login").usernameParameter("email")
                .successHandler((req,res,auth)->res.setStatus(204)).failureHandler((req,res,error)->{
                    res.setStatus(401);res.setContentType("application/json");res.getWriter().write("{\"detail\":\"Invalid email or password.\"}");
                }).permitAll())
            .logout(l->l.logoutUrl("/api/auth/logout").deleteCookies("JSESSIONID").logoutSuccessHandler((req,res,auth)->res.setStatus(204)))
            .exceptionHandling(e->e.authenticationEntryPoint(new HttpStatusEntryPoint(HttpStatus.UNAUTHORIZED))
                .accessDeniedHandler((req,res,error)->{res.setStatus(403);res.setContentType("application/json");res.getWriter().write("{\"detail\":\"Access denied or expired security token. Refresh and try again.\"}");}))
            .headers(h->h.contentSecurityPolicy(c->c.policyDirectives("default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'"))
                .referrerPolicy(r->r.policy(org.springframework.security.web.header.writers.ReferrerPolicyHeaderWriter.ReferrerPolicy.NO_REFERRER)));
        return http.build();
    }
}
