package com.repairdesk;

import static com.repairdesk.Models.*;
import java.nio.charset.StandardCharsets;
import java.util.Locale;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service @Transactional
class AccountService {
    private final Store store;private final PasswordEncoder passwords;
    AccountService(Store store,PasswordEncoder passwords) { this.store=store;this.passwords=passwords; }
    Account create(AccountInput input,String actor) {
        if(input.password().getBytes(StandardCharsets.UTF_8).length>72)
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Passwords must be at most 72 UTF-8 bytes.");
        long id=store.insert("insert into accounts(name,email,password_hash,role) values(?,?,?,?)",input.name().strip(),input.email().strip().toLowerCase(Locale.ROOT),passwords.encode(input.password()),input.role().name());
        store.log(actor,"STAFF_CREATED","Registered "+input.role().name().toLowerCase(Locale.ROOT)+" account for "+input.name().strip());
        return store.one("select * from accounts where id=?",Store.ACCOUNT,id);
    }
}
