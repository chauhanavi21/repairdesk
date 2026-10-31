package com.repairdesk;

import static com.repairdesk.Models.*;
import java.util.Locale;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service @Transactional
class CatalogService {
    private final Store store;
    CatalogService(Store store) { this.store=store; }
    Customer customer(CustomerInput input,String actor) {
        long id=store.insert("insert into customers(name,email,phone) values(?,?,?)",input.name().strip(),input.email().strip().toLowerCase(Locale.ROOT),input.phone().strip());
        store.log(actor,"CUSTOMER_CREATED","Added customer "+input.name().strip());
        return store.one("select * from customers where id=?",Store.CUSTOMER,id);
    }
    Part part(PartInput input,String actor) {
        long id=store.insert("insert into parts(sku,name,quantity,price_cents,threshold) values(?,?,?,?,?)",input.sku().toUpperCase(Locale.ROOT),input.name().strip(),input.quantity(),input.priceCents(),input.threshold());
        store.movement(id,null,input.quantity(),0,actor,"Opening stock");store.log(actor,"PART_CREATED","Added "+input.name().strip()+" to parts catalog");
        return store.one("select * from parts where id=?",Store.PART,id);
    }
    Part restock(long id,RestockInput input,String actor) {
        Part p=store.lockPart(id);
        WorkshopService.require((long)p.quantity()+input.quantity()<=10000000,"The stock limit would be exceeded.");
        store.db().update("update parts set quantity=quantity+? where id=?",input.quantity(),id);
        store.movement(id,null,input.quantity(),0,actor,input.reason().strip());
        store.log(actor,"PART_RESTOCKED","Received "+input.quantity()+" × "+p.name()+": "+input.reason().strip());
        return store.one("select * from parts where id=?",Store.PART,id);
    }
}
