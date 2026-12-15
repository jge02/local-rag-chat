import tailwind from 'tailwindcss'
export default { esbuild:{jsx:'automatic'},
  css:{postcss:{plugins:[tailwind({content:['./src/*.tsx']})]}},
  server:{host:'127.0.0.1',proxy:{'/api':'http://127.0.0.1:8000'}}
}
