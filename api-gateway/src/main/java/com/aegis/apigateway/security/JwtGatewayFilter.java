package com.aegis.apigateway.security;

import io.jsonwebtoken.Claims;
import io.jsonwebtoken.JwtException;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.io.Decoders;
import io.jsonwebtoken.security.Keys;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.cloud.gateway.filter.GatewayFilterChain;
import org.springframework.cloud.gateway.filter.GlobalFilter;
import org.springframework.core.Ordered;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.server.reactive.ServerHttpRequest;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ServerWebExchange;
import reactor.core.publisher.Mono;

import javax.crypto.SecretKey;
import java.nio.charset.StandardCharsets;
import java.util.Set;

@Component
public class JwtGatewayFilter implements GlobalFilter, Ordered {

    private final SecretKey signingKey;

    public JwtGatewayFilter(@Value("${jwt.secret:YWVnaXNlbWVyZ2VuY3lyZXNwb25zZXN5c3RlbXNlY3JldGtleWZvcmp3dHRva2VuMjAyNg==}") String secret) {
        this.signingKey = Keys.hmacShaKeyFor(Decoders.BASE64.decode(secret));
    }

    @Override
    public Mono<Void> filter(ServerWebExchange exchange, GatewayFilterChain chain) {
        String path = exchange.getRequest().getURI().getPath();

        if (isPublic(exchange, path)) {
            return chain.filter(exchange);
        }

        String authorization = exchange.getRequest().getHeaders().getFirst(HttpHeaders.AUTHORIZATION);
        if (authorization == null || !authorization.startsWith("Bearer ")) {
            exchange.getResponse().setStatusCode(HttpStatus.UNAUTHORIZED);
            exchange.getResponse().getHeaders().add("WWW-Authenticate", "Bearer");
            return exchange.getResponse().setComplete();
        }

        try {
            String token = authorization.substring(7);
            Claims claims = Jwts.parserBuilder()
                    .setSigningKey(signingKey)
                    .build()
                    .parseClaimsJws(token)
                    .getBody();

            String role = claims.get("role", String.class);
            String username = claims.getSubject();

            if (!isAuthorized(path, exchange.getRequest().getMethod(), role)) {
                exchange.getResponse().setStatusCode(HttpStatus.FORBIDDEN);
                return exchange.getResponse().setComplete();
            }

            ServerHttpRequest mutated = exchange.getRequest().mutate()
                    .header("X-Aegis-User", username == null ? "" : username)
                    .header("X-Aegis-Role", role == null ? "" : role)
                    .build();
            return chain.filter(exchange.mutate().request(mutated).build());
        } catch (JwtException | IllegalArgumentException ex) {
            exchange.getResponse().setStatusCode(HttpStatus.UNAUTHORIZED);
            exchange.getResponse().getHeaders().add("WWW-Authenticate", "Bearer");
            return exchange.getResponse().setComplete();
        }
    }

    private boolean isPublic(ServerWebExchange exchange, String path) {
        HttpMethod method = exchange.getRequest().getMethod();
        if (method == HttpMethod.OPTIONS) {
            return true;
        }

        return path.startsWith("/auth/login")
                || path.startsWith("/auth/register")
                || path.startsWith("/actuator")
                || path.startsWith("/dispatch/health")
                || (method == HttpMethod.POST && (path.startsWith("/resources") || path.startsWith("/incidents") || path.startsWith("/api/broadcast/dispatch")))
                || ((method == HttpMethod.GET)
                    && (path.startsWith("/incidents")
                        || path.startsWith("/resources")
                        || path.startsWith("/dispatch")
                        || path.startsWith("/api/broadcast/subscribe")
                        || path.startsWith("/api/broadcast/subscribers")));
    }

    private boolean isAuthorized(String path, HttpMethod method, String role) {
        if (role == null) {
            return false;
        }

        String cleanRole = role.startsWith("ROLE_") ? role.substring(5) : role;

        if (method == HttpMethod.GET || method == HttpMethod.OPTIONS) {
            return Set.of("OFFICIAL", "RESPONDER").contains(cleanRole);
        }

        if (method == HttpMethod.DELETE) {
            return "OFFICIAL".equals(cleanRole);
        }

        if (method == HttpMethod.POST || method == HttpMethod.PUT || method == HttpMethod.PATCH) {
            return Set.of("OFFICIAL", "RESPONDER").contains(cleanRole);
        }

        return false;
    }

    @Override
    public int getOrder() {
        return -100;
    }
}
