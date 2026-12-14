interface ControlOptions {
 title:string; settings:HTMLElement; lang?:'en'|'zh';
 colors?:{id:string;label:string;tones:readonly string[];select:()=>void}[];
 groups:{title:string;tours?:boolean;items:[string,()=>void,string?][]}[];
 onSound:()=>void; onSave:()=>void; onCustomize?:()=>void;
}
export function captureColors(canvas:HTMLCanvasElement):HTMLCanvasElement;
export function mountControls(options:ControlOptions):{
 sync:(s:{sound:boolean;ready:boolean;saving:boolean;colorId?:string})=>void;
 close:()=>void; destroy:()=>void;fly:HTMLButtonElement;
};
