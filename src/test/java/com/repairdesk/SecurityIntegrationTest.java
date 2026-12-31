package com.repairdesk;

import static com.repairdesk.Models.*;
import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.*;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;

@SpringBootTest(properties="debug=false") @AutoConfigureMockMvc @ActiveProfiles("test")
class SecurityIntegrationTest {
    @Autowired MockMvc mvc;@Autowired Store store;@Autowired WorkshopService workshop;@Autowired CatalogService catalog;
    Job job() {var c=catalog.customer(new CustomerInput("Private Customer","private@example.test","555-0199"),"test");return workshop.intake(new JobInput(c.id(),store.accounts().getFirst().id(),"PHONE","Private phone","SECRET-SERIAL","Cracked display","STANDARD",LocalDate.now()),"test");}
    @Test void anonymousOperationsAreBlocked() throws Exception {mvc.perform(get("/api/overview")).andExpect(status().isUnauthorized());}
    @Test void publicPortalDoesNotExposeContactSerialOrInternalNotes() throws Exception {
        var j=job();workshop.note(j.id(),new NoteInput("Internal-only diagnostic"),"test");
        mvc.perform(get("/api/portal/"+j.portalToken())).andExpect(status().isOk()).andExpect(jsonPath("$.customerFirstName").value("Private"))
            .andExpect(jsonPath("$.customerEmail").doesNotExist()).andExpect(jsonPath("$.serialNumber").doesNotExist()).andExpect(jsonPath("$.portalToken").doesNotExist())
            .andExpect(content().string(org.hamcrest.Matchers.not(org.hamcrest.Matchers.containsString("Internal-only"))));
    }
    @Test void badTrackingTokenReturns404() throws Exception {mvc.perform(get("/api/portal/invalid")).andExpect(status().isNotFound());}
    @Test void customerApprovalRequiresCsrfEvenWithoutStaffLogin() throws Exception {
        var j=workshop.quote(job().id(),new QuoteInput("Repair",1000,null,0,0),"test");
        mvc.perform(post("/api/portal/"+j.portalToken()+"/decision").contentType(MediaType.APPLICATION_JSON).content("{\"revision\":1,\"decision\":\"APPROVED\"}")).andExpect(status().isForbidden());
        mvc.perform(post("/api/portal/"+j.portalToken()+"/decision").with(csrf()).contentType(MediaType.APPLICATION_JSON).content("{\"revision\":1,\"decision\":\"APPROVED\"}")).andExpect(status().isOk()).andExpect(jsonPath("$.status").value("APPROVED"));
    }
    @Test void itemizedEstimateResponsesKeepTheCustomerViewPrivateAndSupportLegacyInput() throws Exception {
        var j=job();
        var part=catalog.part(new PartInput("P-"+UUID.randomUUID(),"Replacement screen",2,7500,1),"test");
        String endpoint="/api/jobs/"+j.id()+"/estimate";
        mvc.perform(post(endpoint).with(user("tech").roles("TECHNICIAN")).with(csrf()).contentType(MediaType.APPLICATION_JSON)
            .content("""
                {"summary":"Replace display","laborCents":5000,"taxBasisPoints":0,"partId":%d,"partQuantity":1}
                """.formatted(part.id())))
            .andExpect(status().isOk()).andExpect(jsonPath("$.parts[0].partId").value(part.id()))
            .andExpect(jsonPath("$.partName").value("Replacement screen"));
        mvc.perform(post(endpoint).with(user("tech").roles("TECHNICIAN")).with(csrf()).contentType(MediaType.APPLICATION_JSON)
            .content("""
                {"summary":"Revised display repair","laborCents":5000,"taxBasisPoints":0,"parts":[{"partId":%d,"quantity":2}]}
                """.formatted(part.id())))
            .andExpect(status().isOk()).andExpect(jsonPath("$.parts[0].quantity").value(2))
            .andExpect(jsonPath("$.partQuantity").value(2));
        mvc.perform(get("/api/portal/"+j.portalToken())).andExpect(status().isOk())
            .andExpect(jsonPath("$.parts[0].name").value("Replacement screen"))
            .andExpect(jsonPath("$.parts[0].unitCents").value(7500)).andExpect(jsonPath("$.parts[0].partId").doesNotExist());
    }
    @Test void invalidEstimateLinesDoNotAdvanceTheRevision() throws Exception {
        var j=job();
        String endpoint="/api/jobs/"+j.id()+"/estimate";
        for(String parts:new String[]{"[null]","[{\"partId\":1,\"quantity\":0}]",
            "[{\"partId\":1,\"quantity\":1},{\"partId\":1,\"quantity\":1}]"}) {
            mvc.perform(post(endpoint).with(user("tech").roles("TECHNICIAN")).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                .content("{\"summary\":\"Repair\",\"parts\":"+parts+"}")).andExpect(status().isBadRequest());
        }
        mvc.perform(get("/api/jobs/"+j.id()).with(user("tech").roles("TECHNICIAN")))
            .andExpect(status().isOk()).andExpect(jsonPath("$.quoteRevision").value(0))
            .andExpect(jsonPath("$.parts").isEmpty());
    }
    @Test void techniciansCannotManagePartsOrStaff() throws Exception {
        mvc.perform(post("/api/parts").with(user("tech").roles("TECHNICIAN")).with(csrf()).contentType(MediaType.APPLICATION_JSON).content("{\"sku\":\"X\",\"name\":\"Part\",\"quantity\":1,\"priceCents\":100,\"threshold\":1}")).andExpect(status().isForbidden());
        mvc.perform(get("/api/accounts").with(user("tech").roles("TECHNICIAN"))).andExpect(status().isForbidden());
    }
    @Test void csrfProtectsStaffMutations() throws Exception {mvc.perform(post("/api/customers").with(user("owner").roles("OWNER")).contentType(MediaType.APPLICATION_JSON).content("{\"name\":\"Test\",\"email\":\"a@example.test\",\"phone\":\"123\"}")).andExpect(status().isForbidden());}
    @Test void validationRejectsUnknownAndInvalidFields() throws Exception {
        mvc.perform(post("/api/customers").with(user("owner").roles("OWNER")).with(csrf()).contentType(MediaType.APPLICATION_JSON).content("{\"name\":\"\",\"email\":\"invalid\",\"phone\":\"123\"}")).andExpect(status().isBadRequest());
        mvc.perform(post("/api/customers").with(user("owner").roles("OWNER")).with(csrf()).contentType(MediaType.APPLICATION_JSON).content("{\"name\":\"Test\",\"email\":\"a@example.test\",\"phone\":\"123\",\"admin\":true}")).andExpect(status().isBadRequest());
    }
    @Test void staffResponsesNeverIncludePasswordHashes() throws Exception {mvc.perform(get("/api/overview").with(user("owner").roles("OWNER"))).andExpect(status().isOk()).andExpect(jsonPath("$.technicians[0].passwordHash").doesNotExist());}
    @Test void actualSignInAndLogoutWork() throws Exception {
        var result=mvc.perform(post("/api/auth/login").with(csrf()).param("email","owner@test.local").param("password","WorkshopTest!2026")).andExpect(status().isNoContent()).andReturn();
        var session=(MockHttpSession)result.getRequest().getSession(false);
        mvc.perform(get("/api/session").session(session)).andExpect(jsonPath("$.authenticated").value(true)).andExpect(jsonPath("$.user.role").value("OWNER")).andExpect(jsonPath("$.csrfToken").isNotEmpty());
        mvc.perform(post("/api/auth/logout").session(session).with(csrf())).andExpect(status().isNoContent());org.assertj.core.api.Assertions.assertThat(session.isInvalid()).isTrue();
    }
    @Test void csvNeutralizesFormulaCells() throws Exception {
        var c=catalog.customer(new CustomerInput("=SUM(1,2)","export@example.test","123"),"test");workshop.intake(new JobInput(c.id(),store.accounts().getFirst().id(),"LAPTOP","Quoted \"device\"","S","Test","STANDARD",LocalDate.now()),"test");
        mvc.perform(get("/api/reports/jobs.csv").with(user("tech").roles("TECHNICIAN"))).andExpect(status().isOk()).andExpect(content().string(org.hamcrest.Matchers.containsString("\"'=SUM(1,2)\""))).andExpect(content().string(org.hamcrest.Matchers.containsString("\"Quoted \"\"device\"\"\"")));
    }

    @Test void privateNoteCreationReturnsTheNewNoteAndRejectsMissingJobs() throws Exception {
        Job original = job();
        workshop.note(original.id(),new NoteInput("Prior note"),"test");
        mvc.perform(post("/api/jobs/{id}/notes",original.id()).with(user("tech").roles("TECHNICIAN")).with(csrf())
                .contentType(MediaType.APPLICATION_JSON).content("{\"body\":\" New diagnostic note \"}"))
            .andExpect(status().isCreated()).andExpect(jsonPath("$.id").isNumber())
            .andExpect(jsonPath("$.jobId").value(original.id())).andExpect(jsonPath("$.author").value("tech"))
            .andExpect(jsonPath("$.body").value("New diagnostic note")).andExpect(jsonPath("$.createdAt").isNotEmpty());
        mvc.perform(post("/api/jobs/{id}/notes",Long.MAX_VALUE).with(user("tech").roles("TECHNICIAN")).with(csrf())
                .contentType(MediaType.APPLICATION_JSON).content("{\"body\":\"Unknown work order\"}"))
            .andExpect(status().isNotFound());
    }

    @Test void csvExportsOneRowPerJobInDescendingOrderWithSavedEstimateTotals() throws Exception {
        Job older = job(), newer = job();
        var screen = catalog.part(new PartInput("S-"+UUID.randomUUID(),"Screen",2,7500,1),"test");
        var cable = catalog.part(new PartInput("C-"+UUID.randomUUID(),"Cable",2,2000,1),"test");
        workshop.quote(newer.id(),new QuoteInput("Repair",1000,null,0,0,List.of(
            new QuotePartInput(screen.id(),1),new QuotePartInput(cable.id(),1))),"test");

        var result = mvc.perform(get("/api/reports/jobs.csv").with(user("tech").roles("TECHNICIAN")))
            .andExpect(status().isOk()).andExpect(header().string(HttpHeaders.CONTENT_DISPOSITION,"attachment; filename=repairdesk-jobs.csv"))
            .andReturn();
        var rows = result.getResponse().getContentAsString(StandardCharsets.UTF_8).lines().filter(line ->
            line.startsWith(newer.id()+",") || line.startsWith(older.id()+",")).toList();
        assertThat(rows).containsExactly(
            newer.id()+",\"Private Customer\",\"Private phone\",AWAITING_APPROVAL,"+newer.dueDate()+",10500",
            older.id()+",\"Private Customer\",\"Private phone\",INTAKE,"+older.dueDate()+",0");
    }
}
