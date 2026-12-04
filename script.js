
const $=id=>document.getElementById(id);
let tasks=JSON.parse(localStorage.tasks||"[]");
let projects=JSON.parse(localStorage.projects||'["Personal"]');
let history=JSON.parse(localStorage.history||"[]");
let filter="all",seconds=1500,interval=null,dragged=null;
tasks.forEach(t=>{t.sub=t.sub||[];t.notes=t.notes||"";t.repeat=t.repeat||""});

const save=()=>{
localStorage.tasks=JSON.stringify(tasks);
localStorage.projects=JSON.stringify(projects);
localStorage.history=JSON.stringify(history);
};
const log=s=>{history.unshift(s);history=history.slice(0,50);};
const safe=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const today=()=>{let d=new Date();return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`};

function render(){
$("projects").innerHTML=projects.map(p=>`<button data-project="${safe(p)}">▧ ${safe(p)}</button>`).join("");
$("project").innerHTML=projects.map(p=>`<option>${safe(p)}</option>`).join("");
let list=tasks.filter(t=>{
if(filter==="today")return t.due===today()&&!t.done;
if(filter==="upcoming")return t.due>today()&&!t.done;
if(filter==="completed")return t.done;
if(filter.startsWith("project:"))return t.project===filter.slice(8)&&!t.done;
return !t.done;
}).filter(t=>(t.title+" "+t.notes).toLowerCase().includes($("search").value.toLowerCase()));
if(filter==="history"){
$("heading").textContent="Task History";
$("tasks").innerHTML=history.map(h=>`<div class="task">${safe(h)}</div>`).join("")||'<p class="empty">No history yet.</p>';
}else{
$("heading").textContent=filter==="today"?"Today":filter==="upcoming"?"Upcoming":filter==="completed"?"Completed":"My Tasks";
$("tasks").innerHTML=list.map(t=>`
<div class="task ${t.done?"completed":""}" draggable="true" data-id="${t.id}">
<input type="checkbox" ${t.done?"checked":""} onchange="toggle(${t.id})">
<div class="task-content"><strong>${safe(t.title)}</strong><small>${safe(t.project)} · ${t.due||"No date"} · ${t.repeat||"One-time"}</small>
${t.notes?`<div class="note">${safe(t.notes)}</div>`:""}
${t.sub.map(s=>`<div class="sub">• ${safe(s)}</div>`).join("")}
<input placeholder="+ Subtask (Enter)" onkeydown="subtask(event,${t.id})">
</div><span class="priority ${safe(t.priority)}">${safe(t.priority)}</span>
<button class="edit" onclick="editTask(${t.id})">✎</button>
<button class="delete" onclick="removeTask(${t.id})">×</button></div>`).join("")||'<p class="empty">✦ Your desk is clear!</p>';
}
let done=tasks.filter(t=>t.done).length,score=tasks.length?Math.round(done/tasks.length*100):0;
$("total").textContent=tasks.length;$("done").textContent=done;
$("score").textContent=score+"%";$("progress").textContent=score+"% Complete";
$("fill").style.width=score+"%";
document.querySelectorAll("[data-filter],[data-project]").forEach(b=>b.classList.toggle("active",b.dataset.filter===filter||"project:"+b.dataset.project===filter));
renderChart();
}

$("taskForm").onsubmit=e=>{
e.preventDefault();let title=$("taskInput").value.trim();if(!title)return;
tasks.unshift({id:Date.now(),title,due:$("due").value,priority:$("priority").value,project:$("project").value,notes:$("notes").value.trim(),repeat:$("repeat").value,done:false,sub:[]});
log("Created: "+title);save();e.target.reset();render();
};

function editTask(id){
let t=tasks.find(t=>t.id===id);if(!t)return;
let title=prompt("Edit task title:",t.title);if(title===null)return;
if(!title.trim())return alert("Task title cannot be empty.");
let notes=prompt("Edit task notes:",t.notes||"");if(notes===null)return;
t.title=title.trim();t.notes=notes.trim();
log("Edited: "+t.title);save();render();
}

function toggle(id){
let t=tasks.find(t=>t.id===id);if(!t)return;
t.done=!t.done;t.completedAt=t.done?today():null;
log("Updated: "+t.title);
if(t.done&&t.repeat){
let d=new Date((t.due||today())+"T12:00:00");
if(t.repeat==="daily")d.setDate(d.getDate()+1);
if(t.repeat==="weekly")d.setDate(d.getDate()+7);
if(t.repeat==="monthly")d.setMonth(d.getMonth()+1);
let next=d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");
tasks.unshift({...t,id:Date.now()+Math.floor(Math.random()*1000),due:next,done:false,completedAt:null,reminded:false,sub:[]});
log("Next "+t.repeat+" task scheduled: "+t.title);
}
save();render();
}

function removeTask(id){
if(confirm("Delete task?")){let t=tasks.find(t=>t.id===id);log("Deleted: "+t.title);tasks=tasks.filter(t=>t.id!==id);save();render()}
}
function subtask(e,id){
if(e.key==="Enter"&&e.target.value.trim()){tasks.find(t=>t.id===id).sub.push(e.target.value.trim());log("Added subtask");save();render()}
}
$("addProject").onclick=()=>{
let p=prompt("Project name?");
if(p?.trim()&&!projects.includes(p.trim())){projects.push(p.trim());save();render()}
};
document.addEventListener("click",e=>{
let b=e.target.closest("[data-filter],[data-project]");
if(b){filter=b.dataset.filter||"project:"+b.dataset.project;render()}
});
$("search").oninput=render;
$("date").textContent=new Date().toDateString();

// Drag and drop
$("tasks").addEventListener("dragstart",e=>dragged=e.target.closest(".task")?.dataset.id);
$("tasks").addEventListener("dragover",e=>e.preventDefault());
$("tasks").addEventListener("drop",e=>{
e.preventDefault();let target=e.target.closest(".task")?.dataset.id;
let a=tasks.findIndex(t=>t.id==dragged),b=tasks.findIndex(t=>t.id==target);
if(a<0||b<0||a===b)return;
let item=tasks.splice(a,1)[0];tasks.splice(b,0,item);
log("Reordered tasks");save();render();
});

// Weekly completed-task chart
function renderChart(){
let days=Array.from({length:7},(_,i)=>{
let d=new Date();d.setDate(d.getDate()-6+i);
return {date:d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0"),name:d.toLocaleDateString("en",{weekday:"short"})};
});
let counts=days.map(d=>tasks.filter(t=>t.completedAt===d.date).length);
let max=Math.max(1,...counts);
$("weekChart").innerHTML=days.map((d,i)=>`<span data-day="${d.name}" title="${counts[i]} completed" style="--h:${Math.max(6,counts[i]/max*100)}%"></span>`).join("");
}

// Browser reminders
$("reminders").onclick=async()=>{
if(!("Notification"in window))return alert("Notifications are not supported.");
let permission=await Notification.requestPermission();
alert(permission==="granted"?"Reminders enabled!":"Notification permission was not granted.");
checkReminders();
};
function checkReminders(){
if(!("Notification"in window)||Notification.permission!=="granted")return;
tasks.filter(t=>!t.done&&t.due===today()&&t.reminded!==today()).forEach(t=>{
new Notification("TO DO LIST reminder",{body:t.title});
t.reminded=today();save();
});
}

// Focus timer
function show(){$("timer").textContent=String(Math.floor(seconds/60)).padStart(2,"0")+":"+String(seconds%60).padStart(2,"0")}
$("start").onclick=()=>{
if(interval){clearInterval(interval);interval=null;$("start").textContent="Resume";return}
$("start").textContent="Pause";
interval=setInterval(()=>{seconds--;show();if(seconds<=0){clearInterval(interval);interval=null;alert("Focus session complete!");$("start").textContent="Start"}},1000);
};
$("reset").onclick=()=>{clearInterval(interval);interval=null;seconds=1500;show();$("start").textContent="Start"};

// Scroll reveal
if("IntersectionObserver"in window){
let observer=new IntersectionObserver(entries=>entries.forEach(e=>{
if(e.isIntersecting){e.target.classList.add("visible");observer.unobserve(e.target)}
}),{threshold:.1});
document.querySelectorAll(".stats div,.desk,.panel").forEach(el=>{el.classList.add("reveal");observer.observe(el)});
}
render();show();checkReminders();setInterval(checkReminders,60000);
