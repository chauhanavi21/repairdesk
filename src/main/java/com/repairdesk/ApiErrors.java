package com.repairdesk;

import org.springframework.dao.*;
import org.springframework.http.*;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestControllerAdvice
class ApiErrors {
    @ExceptionHandler(ResponseStatusException.class)
    ProblemDetail status(ResponseStatusException e) { return ProblemDetail.forStatusAndDetail(e.getStatusCode(),e.getReason()); }
    @ExceptionHandler(MethodArgumentNotValidException.class)
    ProblemDetail invalid(MethodArgumentNotValidException e) { return ProblemDetail.forStatusAndDetail(HttpStatus.BAD_REQUEST,e.getFieldErrors().stream().map(f->f.getField()+": "+f.getDefaultMessage()).sorted().collect(java.util.stream.Collectors.joining("; "))); }
    @ExceptionHandler(HttpMessageNotReadableException.class)
    ProblemDetail json() { return ProblemDetail.forStatusAndDetail(HttpStatus.BAD_REQUEST,"Invalid JSON, unknown field, or unsupported value."); }
    @ExceptionHandler(DataIntegrityViolationException.class)
    ProblemDetail constraint() { return ProblemDetail.forStatusAndDetail(HttpStatus.CONFLICT,"A record already exists or a database constraint prevents this change."); }
    @ExceptionHandler(PessimisticLockingFailureException.class)
    ProblemDetail busy() { return ProblemDetail.forStatusAndDetail(HttpStatus.CONFLICT,"Another staff member is updating this record. Refresh and try again."); }
}
