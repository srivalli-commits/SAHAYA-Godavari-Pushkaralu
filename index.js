import express from 'express';
import session from 'express-session';
import cors from 'cors';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import crypto from 'node:crypto';

const app = express();
const PORT = process.env.PORT || 4000;
const ORIGIN = process.env.FRONTEND_ORIGIN || 'http://localhost:5173';
const DATA_DIR = process.env.DATA_DIR || path.join(path.dirname(fileURLToPath(import.meta.url)), 'data');
fs.mkdirSync(DATA_DIR, { recursive: true });
const DB_FILE = path.join(DATA_DIR, 'sahaya-demo.json');
const id = prefix => `${prefix}-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
const now = () => new Date().toISOString();
const seed = () => ({
  ghats: Array.from({length:10},(_,i)=>({id:i+1,name:`Godavari Ghat ${i+1}`,location:`Riverfront sector ${i+1} (illustrative)`,isAccessible:i<1,accessibilityFeatures:i<1?['Ramp concept','Assistance desk','Accessible route']:[],availableWheelchairs:i<1?4:0,medicalAvailable:i<3,volunteerCount:i<5?3:1,crowdLevel:['Moderate','High','Low'][i%3],isSample:true})),
  pilgrims:[], bookings:[], emergencies:[], assignments:[], users:[
    {id:'U-ADMIN',name:'Demo Administrator',email:'admin.demo@gmail.com',role:'Administrator',status:'Active'},
    {id:'U-VOL',name:'Demo Volunteer',email:'volunteer.demo@gmail.com',role:'Volunteer',status:'Active'},
    {id:'U-HELP',name:'Demo Help Desk',email:'helpdesk.demo@gmail.com',role:'Help Desk',status:'Active'}
  ], volunteers:[
    {id:'VOL-01',volunteerId:'SAH-V001',name:'Aarav Kumar',availability:'Available',status:'Active',languages:['Telugu','English'],ghat:'Godavari Ghat 1',userId:'U-VOL'},
    {id:'VOL-02',volunteerId:'SAH-V002',name:'Sravya Reddy',availability:'Available',status:'Active',languages:['Telugu','Hindi'],ghat:'Godavari Ghat 2'},
    {id:'VOL-03',volunteerId:'SAH-V003',name:'Rahul Das',availability:'Inactive',status:'Inactive',languages:['English'],ghat:''}
  ], inventory:Array.from({length:12},(_,i)=>({id:`WC-${String(i+1).padStart(3,'0')}`,ghat:'Godavari Ghat 1',status:'Available',pilgrimId:null,bookingId:null,expectedReturnAt:null}))
});
let db;
try { db = JSON.parse(fs.readFileSync(DB_FILE,'utf8')); } catch { db=seed(); save(); }
function save(){ fs.writeFileSync(DB_FILE,JSON.stringify(db,null,2)); }
app.use(cors({origin:ORIGIN.split(',').map(x=>x.trim()),credentials:true}));
app.use(express.json({limit:'1mb'}));
app.use(session({name:'sahaya.sid',secret:process.env.SESSION_SECRET||'change-this-demo-session-secret-before-deploy',resave:false,saveUninitialized:false,cookie:{httpOnly:true,sameSite:process.env.NODE_ENV==='production'?'none':'lax',secure:process.env.NODE_ENV==='production',maxAge:8*60*60*1000}}));
const fail=(res,status,message)=>res.status(status).json({error:message});
const staff=(...roles)=>(req,res,next)=>{if(!req.session.user)return fail(res,401,'Staff sign-in required.');if(roles.length&&!roles.includes(req.session.user.role))return fail(res,403,'You do not have permission for this action.');next();};
function pilgrim(req,res,next){const token=req.get('X-Pilgrim-Token');const p=db.pilgrims.find(x=>x.accessToken===token&&x.id===req.params.id);if(!p)return fail(res,401,'Valid pilgrim session required.');req.pilgrim=p;next();}
const counts=()=>({available_wheelchairs:db.inventory.filter(x=>x.status==='Available').length,total_wheelchairs:db.inventory.length,wheelchairs_in_use:db.inventory.filter(x=>x.status==='In Use').length,pending_bookings:db.bookings.filter(x=>['Requested','Confirmed'].includes(x.status)).length,pending_returns:db.inventory.filter(x=>x.status==='Return Pending').length,available_volunteers:db.volunteers.filter(x=>x.availability==='Available').length});
app.get('/api/ghats',(req,res)=>res.json({items:db.ghats}));
app.get('/api/auth/me',(req,res)=>res.json({user:req.session.user||null}));
app.get('/api/auth/config',(req,res)=>res.json({demoLoginEnabled:true,oauthConfigured:false}));
app.post('/api/auth/logout',(req,res)=>req.session.destroy(()=>res.json({ok:true})));
app.get('/api/auth/login',(req,res)=>res.redirect(`${ORIGIN}/#/login?status=demo-only`));
app.post('/api/demo/login',(req,res)=>{const {role,email,password}=req.body||{};const allowed={'Administrator':'admin.demo@gmail.com','Volunteer':'volunteer.demo@gmail.com','Help Desk':'helpdesk.demo@gmail.com'};if(allowed[role]!==email||password!==(process.env.DEMO_PASSWORD||'SahayaDemo@123'))return fail(res,401,'Invalid demo email, role or password.');const user=db.users.find(x=>x.email===email);req.session.user={id:user.id,name:user.name,email:user.email,role:user.role,status:user.status};res.json({ok:true,user:req.session.user});});
app.get('/api/public/summary',(req,res)=>res.json(counts()));
app.post('/api/pilgrims',(req,res)=>{const b=req.body||{};if(!b.fullName||!b.age||!b.mobile||!b.emergencyContact||!b.accessibilityNeed)return fail(res,400,'Please complete all required fields.');const p={id:id('PIL'),name:String(b.fullName).trim(),age:Number(b.age),mobile:String(b.mobile),gender:b.gender||'',emergencyContact:String(b.emergencyContact),need:b.accessibilityNeed,accessibilityNeed:b.accessibilityNeed,preferredLanguage:b.preferredLanguage||'Telugu',companions:Number(b.companions||0),specialRequirements:b.specialRequirements||'',status:'Registered',selectedGhatId:null,createdAt:now(),accessToken:crypto.randomBytes(24).toString('hex')};db.pilgrims.push(p);save();res.status(201).json({pilgrim:{...p,accessToken:undefined},accessToken:p.accessToken});});
app.get('/api/pilgrims/search',staff('Administrator','Help Desk'),(req,res)=>{const q=String(req.query.q||'').toLowerCase();res.json({items:db.pilgrims.filter(p=>p.id.toLowerCase().includes(q)||p.name.toLowerCase().includes(q)).map(p=>({...p,accessToken:undefined}))});});
app.get('/api/pilgrims/:id',pilgrim,(req,res)=>{const {accessToken,...p}=req.pilgrim;res.json(p);});
app.post('/api/pilgrims/:id/ghat',pilgrim,(req,res)=>{const g=db.ghats.find(x=>x.id===Number(req.body.ghatId));if(!g)return fail(res,404,'Ghat not found.');req.pilgrim.selectedGhatId=g.id;req.pilgrim.status='Ghat selected';save();res.json({ok:true});});
app.get('/api/pilgrims/:id/bookings',pilgrim,(req,res)=>res.json({items:db.bookings.filter(b=>b.pilgrimId===req.pilgrim.id)}));
app.get('/api/pilgrims/:id/journey',pilgrim,(req,res)=>{const p=req.pilgrim;const bookings=db.bookings.filter(b=>b.pilgrimId===p.id).sort((a,b)=>b.createdAt.localeCompare(a.createdAt));const assignments=db.assignments.filter(a=>a.pilgrimId===p.id).map(a=>({...a,volunteer_name:db.volunteers.find(v=>v.id===a.volunteerId)?.name||''}));const b=bookings[0];const done={registration_completed:true,ghat_selected:!!p.selectedGhatId,wheelchair_booked:!!b,volunteer_assigned:assignments.length>0,assistance_in_progress:assignments.some(a=>a.status==='In Progress'),safe_exit_completed:assignments.some(a=>a.status==='Completed'),wheelchair_returned:db.inventory.some(x=>x.bookingId===b?.id&&x.status==='Available')};res.json({pilgrim:{id:p.id,name:p.name,status:p.status},selectedGhat:db.ghats.find(g=>g.id===p.selectedGhatId)||null,bookings,assignments,steps:Object.entries(done).map(([key,complete])=>({key,complete}))});});
app.post('/api/bookings',(req,res)=>{const token=req.get('X-Pilgrim-Token');const p=db.pilgrims.find(x=>x.id===req.body.pilgrimId&&x.accessToken===token);if(!p)return fail(res,401,'Valid pilgrim session required.');const g=db.ghats.find(x=>x.id===Number(req.body.ghatId));if(!g)return fail(res,400,'Choose a valid ghat.');const chair=db.inventory.find(x=>x.status==='Available');if(!chair)return fail(res,409,'No sample wheelchairs are currently available.');const b={id:id('BK'),pilgrimId:p.id,pilgrimName:p.name,ghat:g.name,ghatId:g.id,preferredDate:req.body.preferredDate,timeSlot:req.body.timeSlot,wheelchairType:req.body.wheelchairType,pickupPoint:req.body.pickupPoint,durationHours:Number(req.body.durationHours||1),status:'Confirmed',createdAt:now(),expectedReturnAt:new Date(Date.now()+Number(req.body.durationHours||1)*3600000).toISOString()};chair.status='Reserved';chair.pilgrimId=p.id;chair.bookingId=b.id;chair.expectedReturnAt=b.expectedReturnAt;chair.ghat=g.name;db.bookings.unshift(b);p.status='Wheelchair booked';save();res.status(201).json(b);});
app.post('/api/bookings/:id/cancel',(req,res)=>{const token=req.get('X-Pilgrim-Token');const b=db.bookings.find(x=>x.id===req.params.id);const p=db.pilgrims.find(x=>x.id===b?.pilgrimId&&x.accessToken===token);if(!b||!p)return fail(res,404,'Booking not found.');b.status='Cancelled';db.inventory.filter(x=>x.bookingId===b.id).forEach(x=>Object.assign(x,{status:'Available',pilgrimId:null,bookingId:null,expectedReturnAt:null}));save();res.json({ok:true});});
app.get('/api/volunteers',staff('Administrator','Help Desk'),(req,res)=>res.json({items:db.volunteers}));
app.post('/api/assignments',staff('Administrator','Help Desk'),(req,res)=>{const v=db.volunteers.find(x=>x.id===req.body.volunteerId),p=db.pilgrims.find(x=>x.id===req.body.pilgrimId);if(!v||!p)return fail(res,404,'Volunteer or pilgrim not found.');let a=db.assignments.find(x=>x.pilgrimId===p.id&&x.status!=='Completed');if(a){a.volunteerId=v.id;a.status='Assigned';}else{a={id:id('ASG'),volunteerId:v.id,pilgrimId:p.id,status:'Assigned',createdAt:now()};db.assignments.push(a);}v.availability='Assigned';p.status='Volunteer assigned';save();res.json(a);});
app.get('/api/staff/bookings',staff('Administrator','Help Desk'),(req,res)=>res.json({items:db.bookings}));
app.get('/api/emergencies',(req,res)=>{if(!req.session.user)return fail(res,401,'Staff sign-in required.');res.json({items:db.emergencies});});
app.post('/api/emergencies',(req,res)=>{const token=req.get('X-Pilgrim-Token');let p=null;if(req.body.pilgrimId){p=db.pilgrims.find(x=>x.id===req.body.pilgrimId);if(!req.session.user&&p?.accessToken!==token)return fail(res,401,'Valid pilgrim session required.');}else if(!req.session.user)return fail(res,401,'Sign in or register to create a simulation.');const e={id:id('SOS'),pilgrimId:p?.id||null,status:'Received (demo)',simulated:true,createdAt:now()};db.emergencies.unshift(e);save();res.status(201).json(e);});
app.patch('/api/emergencies/:id',staff('Administrator','Help Desk'),(req,res)=>{const e=db.emergencies.find(x=>x.id===req.params.id);if(!e)return fail(res,404,'Request not found.');if(!['Received (demo)','In Progress (demo)','Resolved (demo)'].includes(req.body.status))return fail(res,400,'Invalid status.');e.status=req.body.status;save();res.json(e);});
app.get('/api/admin/inventory',staff('Administrator'),(req,res)=>res.json({items:db.inventory}));
app.post('/api/admin/inventory/:id/:action',staff('Administrator'),(req,res)=>{const x=db.inventory.find(i=>i.id===req.params.id);if(!x)return fail(res,404,'Inventory item not found.');if(req.params.action==='issue'){if(x.status!=='Available')return fail(res,409,'Item is not available.');x.status='In Use';}else if(req.params.action==='return'){x.status='Available';x.pilgrimId=null;x.bookingId=null;x.expectedReturnAt=null;}else return fail(res,400,'Unknown inventory action.');save();res.json(x);});
app.get('/api/admin/summary',staff('Administrator'),(req,res)=>{const c=counts();const active=db.bookings.filter(b=>['Requested','Confirmed'].includes(b.status)).length;res.json({...c,registered_pilgrims:db.pilgrims.length,active_assistance:active,ghatDemand:db.ghats.map(g=>({name:g.name,count:db.bookings.filter(b=>b.ghatId===g.id&&b.status!=='Cancelled').length})),emergencyStatus:['Received (demo)','In Progress (demo)','Resolved (demo)'].map(name=>({name,count:db.emergencies.filter(e=>e.status===name).length}))});});
app.get('/api/admin/daily',staff('Administrator'),(req,res)=>{const days=Array.from({length:7},(_,i)=>{const d=new Date();d.setDate(d.getDate()-(6-i));const key=d.toISOString().slice(0,10);return {name:d.toLocaleDateString('en',{weekday:'short'}),count:db.pilgrims.filter(p=>p.createdAt.slice(0,10)===key).length};});res.json({items:days});});
app.get('/api/admin/users',staff('Administrator'),(req,res)=>res.json({items:db.users}));
app.put('/api/admin/users/:id/role',staff('Administrator'),(req,res)=>{const u=db.users.find(x=>x.id===req.params.id);if(!u)return fail(res,404,'User not found.');if(!['Pending','Volunteer','Help Desk','Administrator'].includes(req.body.role))return fail(res,400,'Invalid role.');u.role=req.body.role;save();res.json(u);});
app.get('/api/operations/:ghatId',staff('Administrator'),(req,res)=>{const g=db.ghats.find(x=>x.id===Number(req.params.ghatId));if(!g)return fail(res,404,'Ghat not found.');const c=counts();res.json({ghat:g,entryGate:'Gate A',exitGate:'Gate B',queueStatus:'Illustrative monitoring',crowdDensity:g.crowdLevel,wheelchairPickupPoint:'Main assistance desk',medicalPoint:g.medicalAvailable?'Medical point (sample)':'Not listed',volunteerDesk:'Volunteer desk (sample)',emergencyRoute:'Follow locally approved emergency plans.',counts:c});});
app.get('/api/volunteer/me',staff('Volunteer'),(req,res)=>{const v=db.volunteers.find(x=>x.userId===req.session.user.id)||db.volunteers[0];const tasks=db.assignments.filter(a=>a.volunteerId===v.id).map(a=>{const p=db.pilgrims.find(x=>x.id===a.pilgrimId),b=db.bookings.find(x=>x.pilgrimId===a.pilgrimId);return {...a,pilgrimName:p?.name||'Unknown',accessibilityNeed:p?.need||'Not specified',ghat:db.ghats.find(g=>g.id===p?.selectedGhatId)?.name||b?.ghat||'',bookingId:b?.id||null};});res.json({profile:v,tasks});});
app.patch('/api/volunteer/assignments/:id',staff('Volunteer'),(req,res)=>{const a=db.assignments.find(x=>x.id===req.params.id&&db.volunteers.find(v=>v.id===x.volunteerId)?.userId===req.session.user.id);if(!a)return fail(res,404,'Assignment not found.');if(!['Accepted','In Progress','Completed'].includes(req.body.status))return fail(res,400,'Invalid task status.');a.status=req.body.status;const v=db.volunteers.find(x=>x.id===a.volunteerId);if(req.body.status==='Completed'&&v)v.availability='Available';save();res.json(a);});
app.get('/health',(req,res)=>res.json({status:'ok',service:'SAHAYA API'}));
app.use((req,res)=>fail(res,404,'API route not found.'));
app.listen(PORT,()=>console.log(`SAHAYA API listening on ${PORT}`));
