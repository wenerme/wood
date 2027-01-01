// glibc-only development measurement shim. Count public allocator calls and
// requested sizes, not live memory or actual bytes copied by realloc.
// No engine, credential, network or host data access.
#define _GNU_SOURCE
#include <stdatomic.h>
#include <stdint.h>
#include <stddef.h>
#include <unistd.h>
extern void *__libc_malloc(size_t);
extern void *__libc_calloc(size_t,size_t);
extern void *__libc_realloc(void *,size_t);
extern void __libc_free(void *);
static _Atomic uint64_t malloc_calls, calloc_calls, realloc_calls, free_calls;
static _Atomic uint64_t malloc_bytes, calloc_bytes, realloc_bytes;
#define ADD(c,n) atomic_fetch_add_explicit(&(c),(uint64_t)(n),memory_order_relaxed)
void *malloc(size_t n){ADD(malloc_calls,1);ADD(malloc_bytes,n);return __libc_malloc(n);}
void *calloc(size_t n,size_t size){ADD(calloc_calls,1);ADD(calloc_bytes,n*size);return __libc_calloc(n,size);}
void *realloc(void *p,size_t n){ADD(realloc_calls,1);ADD(realloc_bytes,n);return __libc_realloc(p,n);}
void free(void *p){if(p)ADD(free_calls,1);__libc_free(p);}
static char *append(char *p,const char*s){while(*s)*p++=*s++;return p;}
static char *num(char*p,uint64_t n){char t[24];unsigned i=0;do{t[i++]=(char)('0'+n%10);n/=10;}while(n);while(i)*p++=t[--i];return p;}
#define FIELD(name) p=append(p,#name "=");p=num(p,atomic_load_explicit(&name,memory_order_relaxed));*p++=' ';
__attribute__((destructor)) static void report(void){
    char line[512],*p=line;
    p=append(p,"allocation_probe ");
    FIELD(malloc_calls) FIELD(calloc_calls) FIELD(realloc_calls) FIELD(free_calls)
    FIELD(malloc_bytes) FIELD(calloc_bytes) FIELD(realloc_bytes)
    *p++='\n'; (void)write(STDERR_FILENO,line,(size_t)(p-line));
}
