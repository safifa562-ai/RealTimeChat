(() => {
  const $ = id => document.getElementById(id);
  const notice = (message, error=false) => { $("notice").textContent=message; $("notice").classList.toggle("error",error); };
  const token = () => localStorage.getItem("token") || localStorage.getItem("authToken") || "";
  const headers = () => ({ "Content-Type":"application/json", ...(token()?{Authorization:"Bearer "+token()}: {}) });
  let reports=[], filter="all";
  async function api(url, options={}) {
    const response=await fetch(url,{...options,headers:{...headers(),...(options.headers||{})}});
    const data=await response.json().catch(()=>({}));
    if(!response.ok) throw new Error(data.error || "Request failed ("+response.status+")");
    return data;
  }
  function renderStats(counts) {
    const labels={users:"Accounts",messages:"Messages",social_posts:"Posts",user_statuses:"Active/story records",social_follows:"Follows",user_reports:"User reports",social_post_reports:"Post reports"};
    $("stats").innerHTML=Object.entries(labels).map(([key,label])=>'<article class="stat"><span>'+label+'</span><strong>'+(counts[key]===null?"—":Number(counts[key]||0).toLocaleString())+'</strong></article>').join("");
  }
  function renderReports() {
    const rows=reports.filter(r=>filter==="all"||r.type===filter);
    if(!rows.length){$("reports").innerHTML='<div class="empty">No reports in this view.</div>';return;}
    $("reports").innerHTML=rows.map(r=>{
      const statuses=r.type==="user"?["open","reviewing","resolved","dismissed"]:["pending","reviewed","dismissed","actioned"];
      return '<article class="report"><div><strong>'+(r.type==="user"?"User report":"Post report")+' #'+r.id+' · '+r.reason+'</strong><p>Reporter: '+r.reporter_id+' · Target: '+r.reported_user_id+(r.post_id?' · Post: '+r.post_id:'')+'</p><p>'+String(r.details||"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))+'</p><p>Status: '+r.status+' · '+new Date(r.created_at).toLocaleString()+'</p></div><div class="actions"><select aria-label="Report status" data-status="'+r.type+':'+r.id+'">'+statuses.map(s=>'<option '+(s===r.status?'selected':'')+'>'+s+'</option>').join("")+'</select><button data-save="'+r.type+':'+r.id+'">Save</button></div></article>';
    }).join("");
    $("reports").querySelectorAll("[data-save]").forEach(btn=>btn.addEventListener("click",async()=>{
      const [type,id]=btn.dataset.save, select=$("reports").querySelector('[data-status="'+type+':'+id+'"]');
      btn.disabled=true;
      try{await api('/api/admin/reports/'+type+'/'+id,{method:"PATCH",body:JSON.stringify({status:select.value})});notice("Report #"+id+" updated.");await load();}
      catch(e){notice(e.message,true);btn.disabled=false;}
    }));
  }
  async function load(){
    try{
      const [overview,moderation]=await Promise.all([api("/api/admin/overview"),api("/api/admin/reports")]);
      renderStats(overview.counts||{});
      reports=[...(moderation.userReports||[]),...(moderation.postReports||[])].sort((a,b)=>new Date(b.created_at)-new Date(a.created_at));
      renderReports();notice("Administrator access verified.");
    }catch(e){notice(e.message,true);$("stats").innerHTML="";$("reports").innerHTML='<div class="empty">Reports are unavailable until admin access and database setup are complete.</div>';}
  }
  document.querySelectorAll("[data-kind]").forEach(btn=>btn.addEventListener("click",()=>{filter=btn.dataset.kind;document.querySelectorAll("[data-kind]").forEach(x=>x.classList.toggle("active",x===btn));renderReports();}));
  $("refresh").addEventListener("click",load);
  load();
})();
