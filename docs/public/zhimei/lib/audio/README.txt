录音兼容解码器

convert.js 是独立运行的音频解码 Worker，使用 GPL-2.0 发布。输入是 File，输出是 16 kHz 单声道 PCM。网页优先使用浏览器原生解码。

下列解码器来自 https://github.com/audiojs/decode
@audio/decode-aac 1.6.0    GPL-2.0    aac-LICENSE.txt 与 GPL2.txt
@audio/decode-amr 1.3.1    Apache-2.0  amr-LICENSE.txt
@audio/decode-mp3 1.3.1    MIT         mp3-LICENSE.txt
@audio/decode-wav 2.0.1    MIT         wav-LICENSE.txt

各模块的 index.js 按格式命名为 decode-*.js。AAC 包含 alac.js、src/aac.wasm.js 及其构建文件。
AAC 来源 https://github.com/audiojs/decode/tree/1c88e2371bc5ef978c5c25b15c27aacbcea6b04a/packages/decode-aac
FAAD2 源码 https://github.com/knik0/faad2/tree/f2f4e8e8093df276fb1f6f96eb69efd37aba3da3
此目录随附完整的 faad2-source.zip、接口文件 src/aac_glue.c 及构建脚本 build.sh。
重建 AAC 解码器时，解压 faad2-source.zip，将解压出的顶层目录置于本目录下并命名为 lib/faad2（即 lib/faad2/include、lib/faad2/libfaad）。配置 Emscripten 的 emcc 与 Python 3 后，在本目录执行 bash build.sh。

