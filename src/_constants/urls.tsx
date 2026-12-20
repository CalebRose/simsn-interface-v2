/*
  Football URLs
*/
const fbaLocal = "http://localhost:5001/api/";
const fbaApiURL = "https://simfba.azurewebsites.net/api/";
export const fbaUrl = fbaApiURL;
const localWSURL = "ws://localhost:5001/ws";
const FBAWSURL = "wss://simfba.azurewebsites.net/ws";
export const fba_ws = FBAWSURL;

/*
  Forum URLs
*/
export const imagekitAuthUrl = `${fbaApiURL}imagekit/auth/`;

/*
  Basketball URLs
*/
const localBBAWSURL = "ws://localhost:8081/ws";
const BBAWSURL = "wss://simnba.azurewebsites.net/ws";
export const bba_ws = BBAWSURL;

const bbaLocal = "http://localhost:8081/api/";
const bbaAPIUrl = "https://simnba.azurewebsites.net/api/";
export const bbaUrl = bbaAPIUrl;

/*
  Hockey URLs
*/
const hckLocal = "http://localhost:8080/api/";
const hckApiURL =
  "https://simhck-hqd2bme9gse5d7g9.westus-01.azurewebsites.net/api/";
const localHckWSUrl = "ws://localhost:8080/ws";
const HCKWSURL = "wss://simhck-hqd2bme9gse5d7g9.westus-01.azurewebsites.net/ws";

export const hckUrl = hckApiURL;
export const hck_ws = HCKWSURL;

/*
  Baseball URLs
*/
const localBASEBALL = "https://localhost:6001/api/";
const baseballApiURL =
  "https://simbaseball.afwh.app/api/v1/";
export const baseballUrl = baseballApiURL;
const localBASEBALLWS = "ws://localhost:6001/ws";
const baseballWSURL = "wss://simbaseball.afwh.app/ws";
export const baseball_ws = baseballWSURL;

/*
  Volleyball URLs
*/
// The API's own address (no /api/v1): replay faces and logos are served
// from it too.
const vbApiOrigin = "https://vb-api.afwh.app";
export const vbOrigin = vbApiOrigin;
export const vbUrl = `${vbApiOrigin}/api/v1`;

/*
  SimF1 (ProjectScuderia) URLs
*/
const f1Local = "http://localhost:8080/api/";
export const f1Url = import.meta.env.VITE_SIMF1_API_URL || f1Local;
const f1LocalWS = "ws://localhost:8080/ws/f1";
export const f1_ws = import.meta.env.VITE_SIMF1_WS_URL || f1LocalWS;
