package com.repairdesk;

import static com.repairdesk.Models.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.*;
import java.time.LocalDate;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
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
}
