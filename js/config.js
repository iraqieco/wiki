// js/config.js
const DEFAULT_SUPABASE_URL = "https://rmqtopxawrrgntcqqnpa.supabase.co";
const DEFAULT_SUPABASE_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InJtcXRvcHhhd3JyZ250Y3FxbnBhIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODI3OTIxMzQsImV4cCI6MjA5ODM2ODEzNH0.HoExHY9oNFdryWUC2u2UELLPfBNhH3P4L3zS03dvELA";
const DEFAULT_TABLE_NAME = "organisms";
const AUTO_REFRESH_INTERVAL_MS = 15 * 60 * 1000;

const UNDEFINED_LABEL = "غير محدد";

const FALLBACK_DATA = [
  {
    id: 1,
    arabic_name: "النعام الشائع",
    scientific_name: "Struthio camelus",
    kingdom: "الحيوانات",
    taxon_group: "الطيور",
    status: "EX",
    description: "نوع منقرض محلياً في العراق ضمن فصيلة النعاميات.",
    image_url: "",
    image_credit: "",
    image_source_url: ""
  }
];

let allSpecies = [];
let rawDbRecords = [];
let dataSourceInfo = "بيانات تجريبية";
let lastSyncTime = null;
let supabaseClient = null;
let currentAuthUser = null;
let realtimeChannel = null;
