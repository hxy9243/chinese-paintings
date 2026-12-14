#define GL_GLEXT_PROTOTYPES
#include <GL/glcorearb.h>
#include <node_api.h>
#include <unordered_map>
#include <string>
#include <cstdio>
#include <cstdlib>
using namespace std;
extern "C" {
void *eglGetPlatformDisplay(int,void*,void*);
int eglInitialize(void*,void*,void*);
int eglChooseConfig(void*,const int*,void**,int,int*);
void *eglCreatePbufferSurface(void*,void*,const int*);
void *eglCreateContext(void*,void*,void*,const int*);
int eglMakeCurrent(void*,void*,void*,void*);
}
using V=napi_value;
static napi_env E; static V v[16];
#define FUNC(x) V x(napi_env env,napi_callback_info ci){E=env;size_t argc=16;napi_get_cb_info(E,ci,&argc,v,NULL,NULL);
V num(int n){V r;napi_create_int32(E,n,&r);return r;}
int i(V n){int t=0;napi_get_value_int32(E,n,&t);return t;}
int I(int j){return i(v[j]);}
string str(V n){size_t len;napi_get_value_string_utf8(E,n,NULL,0,&len);string s(len,' ');napi_get_value_string_utf8(E,n,s.data(),len+1,&len);return s;}
void* data(V a,size_t& n){void* p;napi_get_typedarray_info(E,a,NULL,&n,&p,NULL,NULL);return p;}
int w,h;
GLuint tex,fbo;
FUNC(init)
 w=I(0);h=I(1);auto d=eglGetPlatformDisplay(0x31DD,NULL,NULL);eglInitialize(d,NULL,NULL);
 int cf[]={0x3033,1,0x3040,64,0x3024,8,0x3023,8,0x3022,8,0x3021,8,0x3025,24,0x3038};
 int sz[]={0x3057,w,0x3056,h,0x3038},ctx[]={0x3098,3,0x3038},nc=0;void *c;
 eglChooseConfig(d,cf,&c,1,&nc);if(!nc)abort();
 auto s=eglCreatePbufferSurface(d,c,sz);auto a=eglCreateContext(d,c,NULL,ctx);
 if(!eglMakeCurrent(d,s,s,a))abort();
 fprintf(stderr,"Renderer %s\n",glGetString(GL_RENDERER));
 glGenTextures(1,&tex);glBindTexture(GL_TEXTURE_2D,tex);glTexImage2D(GL_TEXTURE_2D,0,GL_RGBA8,w,h,0,GL_RGBA,GL_UNSIGNED_BYTE,NULL);
 for(auto p:{GL_TEXTURE_MIN_FILTER,GL_TEXTURE_MAG_FILTER})glTexParameteri(GL_TEXTURE_2D,p,GL_LINEAR);
 for(auto p:{GL_TEXTURE_WRAP_S,GL_TEXTURE_WRAP_T})glTexParameteri(GL_TEXTURE_2D,p,GL_CLAMP_TO_EDGE);
 glGenFramebuffers(1,&fbo);glBindFramebuffer(GL_FRAMEBUFFER,fbo);glFramebufferTexture2D(GL_FRAMEBUFFER,GL_COLOR_ATTACHMENT0,GL_TEXTURE_2D,tex,0);
 GLuint z;glGenRenderbuffers(1,&z);glBindRenderbuffer(GL_RENDERBUFFER,z);glRenderbufferStorage(GL_RENDERBUFFER,GL_DEPTH_COMPONENT24,w,h);glFramebufferRenderbuffer(GL_FRAMEBUFFER,GL_DEPTH_ATTACHMENT,GL_RENDERBUFFER,z);
 glViewport(0,0,w,h);glDepthFunc(GL_LEQUAL);glBlendFuncSeparate(GL_SRC_ALPHA,GL_ONE_MINUS_SRC_ALPHA,GL_ONE,GL_ONE_MINUS_SRC_ALPHA);
 return num(glCheckFramebufferStatus(GL_FRAMEBUFFER));}
FUNC(start)
 glBindFramebuffer(GL_FRAMEBUFFER,I(0)?0:fbo);glDepthMask(GL_TRUE);glClearColor(0,0,0,0);glClear(GL_COLOR_BUFFER_BIT|GL_DEPTH_BUFFER_BIT);
 if(I(0)){glDisable(GL_DEPTH_TEST);glDisable(GL_BLEND);glBindTexture(GL_TEXTURE_2D,tex);}else{glEnable(GL_DEPTH_TEST);glEnable(GL_BLEND);glBindTexture(GL_TEXTURE_2D,0);}
 return NULL;}
FUNC(program)
 auto p=glCreateProgram();char log[4096];int ok;
 for(int k=0;k<2;k++){auto a=glCreateShader(k?GL_FRAGMENT_SHADER:GL_VERTEX_SHADER);auto s=str(v[k]);auto ptr=s.c_str();glShaderSource(a,1,&ptr,0);glCompileShader(a);glGetShaderiv(a,GL_COMPILE_STATUS,&ok);
 if(!ok){glGetShaderInfoLog(a,sizeof(log),0,log);fprintf(stderr,"%s\n",log);exit(1);}glAttachShader(p,a);}
 glLinkProgram(p);glGetProgramiv(p,GL_LINK_STATUS,&ok);if(!ok){glGetProgramInfoLog(p,sizeof(log),0,log);fprintf(stderr,"%s\n",log);exit(1);}
 return num(p);}
FUNC(loc) return num(I(2)?glGetAttribLocation(I(0),str(v[1]).c_str()):glGetUniformLocation(I(0),str(v[1]).c_str()));}
FUNC(use) glUseProgram(I(0));return NULL;}
FUNC(uniform)
 size_t n;float *x=(float*)data(v[1],n);int a=I(0);switch(I(2)){
 case 1:glUniform1fv(a,n,x);break;case 2:glUniform2fv(a,n/2,x);break;case 3:glUniform3fv(a,n/3,x);break;case 4:glUniform4fv(a,n/4,x);break;case 16:glUniformMatrix4fv(a,1,0,x);break;
 }return NULL;}
FUNC(upload)
 GLuint b=I(0);if(!b)glGenBuffers(1,&b);size_t n;void *x=data(v[1],n);glBindBuffer(GL_ARRAY_BUFFER,b);glBufferData(GL_ARRAY_BUFFER,n*I(2),x,I(3)?GL_STREAM_DRAW:GL_STATIC_DRAW);return num(b);}
FUNC(vao)
 GLuint a;glGenVertexArrays(1,&a);glBindVertexArray(a);glBindBuffer(GL_ELEMENT_ARRAY_BUFFER,I(0));return num(a);}
FUNC(attr)
 glBindBuffer(GL_ARRAY_BUFFER,I(0));int a=I(1),sz=I(2);for(int k=0;k<(sz==16?4:1);k++){
 glEnableVertexAttribArray(a+k);glVertexAttribPointer(a+k,sz==16?4:sz,GL_FLOAT,0,sz*4,(void*)(intptr_t)(k*16));glVertexAttribDivisor(a+k,I(3));}return NULL;}
FUNC(draw)
 glBindVertexArray(I(0));glDepthMask(I(5));if(I(2)) glDrawElementsInstanced(I(1),I(3),I(2),0,I(4));else glDrawArraysInstanced(I(1),0,I(3),I(4));return NULL;}
FUNC(readpixels)
 V r;void* p;napi_create_buffer(E,w*h*4,&p,&r);glReadPixels(0,0,w,h,GL_RGBA,GL_UNSIGNED_BYTE,p);int err=glGetError();if(err)fprintf(stderr,"GL error %x\n",err);return r;}
#define ADD(f) {V a;napi_create_function(env,#f,NAPI_AUTO_LENGTH,f,0,&a);napi_set_named_property(env,exports,#f,a);}
NAPI_MODULE_INIT(){ADD(init)ADD(start)ADD(program)ADD(loc)ADD(use)ADD(uniform)ADD(upload)ADD(vao)ADD(attr)ADD(draw)ADD(readpixels)return exports;}
