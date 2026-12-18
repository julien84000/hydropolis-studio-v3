'use strict';
const {renderReviewedMetalFinish}=require('./reviewed-metal-finish');
// The coordinates are anchored to the verified 400×600 factory crops.
// No guessed material mask is used on other products or photographs.
const profiles=Object.freeze({
 '/alpi-official-media/b804d61daaf4ada7b18e.webp': {width:400,height:600,sha256:'360fc1dd18c9d3c13a55061841a8b85b8310cea40729f7315ad64b9631d14a8e',keep:[
  [[210,145],[216,140],[225,141],[230,149],[232,174],[230,186],[225,191],[214,190],[210,183],[210,165]],
  [[222,104],[232,104],[240,111],[240,122],[236,129],[229,131],[223,125],[221,113]]
 ]},
 '/alpi-model-media/lo41100-cr.webp': {width:400,height:600,sha256:'3bb557e48f0d625deea537e0edefbd59370f78a44c16195cf25b988ca666f27e',keep:[
  [[155,123],[164,118],[181,114],[200,110],[224,109],[234,110],[244,114],[250,124],[249,135],[244,141],[225,146],[204,149],[180,151],[165,148],[158,143],[166,138],[165,131],[161,126]]
 ]}
});

function renderAlpiFinish(bytes,target,source){
 return renderReviewedMetalFinish(bytes,target,Object.hasOwn(profiles,source)?profiles[source]:null);
}
module.exports={renderAlpiFinish};
